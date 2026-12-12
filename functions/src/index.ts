import * as functions from 'firebase-functions';
import * as cors from 'cors';
import * as Busboy from 'busboy';
import { mainAppAuth, sharedStorage } from './firebase-admin';
import { DecodedIdToken } from 'firebase-admin/auth';
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, sanitizeFilename } from './uploadValidation';

// Enable CORS for your frontend URL
const corsHandler = cors({ origin: true });

export const attendifyUploadFile = functions.https.onRequest((req, res) => {
  // Handle CORS preflight requests
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    // 1. Authenticate the user
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).send('Unauthorized: No token provided.');
      return;
    }
    const idToken = authHeader.split('Bearer ')[1];

    let decodedToken: DecodedIdToken;
    try {
      decodedToken = await mainAppAuth.verifyIdToken(idToken);
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(403).send('Unauthorized: Invalid token.');
      return;
    }

    const userId = decodedToken.uid;

    // 2. Stream the upload straight to the shared bucket (busboy v1 API: 'file' => (name, stream, info)).
    const busboy = Busboy({ headers: req.headers, limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
    const bucket = sharedStorage.bucket();

    let responded = false;
    const respond = (status: number, body: unknown) => {
      if (responded) return;
      responded = true;
      res.status(status).send(body);
    };

    let upload: { destination: string; done: Promise<void>; truncated: () => boolean } | null = null;

    busboy.on('file', (fieldname: string, stream: NodeJS.ReadableStream, info: Busboy.FileInfo) => {
      if (fieldname !== 'file' || upload) {
        stream.resume();
        return;
      }
      if (!ALLOWED_IMAGE_TYPES.has(info.mimeType)) {
        stream.resume();
        respond(412, 'Invalid file type. Only JPEG, PNG and WebP images are allowed.');
        return;
      }

      const destination = `attendify/uploads/${userId}/${Date.now()}-${sanitizeFilename(info.filename)}`;
      const gcsFile = bucket.file(destination);
      let truncated = false;
      stream.on('limit', () => {
        truncated = true;
      });

      const done = new Promise<void>((resolve, reject) => {
        const out = gcsFile.createWriteStream({ metadata: { contentType: info.mimeType }, resumable: false });
        out.on('error', reject);
        out.on('finish', resolve);
        stream.pipe(out);
      });
      upload = { destination, done, truncated: () => truncated };
    });

    busboy.on('error', (err: Error) => {
      console.error('Upload parse error:', err);
      respond(400, 'Malformed upload.');
    });

    busboy.on('finish', async () => {
      if (responded) return;
      if (!upload) {
        respond(400, 'No file provided for upload.');
        return;
      }

      const file = bucket.file(upload.destination);
      try {
        await upload.done;
        if (upload.truncated()) {
          await file.delete({ ignoreNotFound: true });
          respond(413, 'File size exceeds 5MB limit.');
          return;
        }
        // 3. Expose the uploaded image (existing behaviour — see docs/audits/security-audit.md SEC-09).
        await file.makePublic();
        respond(200, {
          message: 'File uploaded successfully.',
          url: file.publicUrl(),
          path: upload.destination,
        });
      } catch (err) {
        console.error('File upload failed:', err);
        respond(500, { message: 'Failed to upload file.' });
      }
    });

    // Cloud Functions buffers the body; feed rawBody when available, else pipe the request.
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
    if (rawBody) {
      busboy.end(rawBody);
    } else {
      req.pipe(busboy);
    }
  });
});
