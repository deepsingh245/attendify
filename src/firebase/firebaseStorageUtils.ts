import { initializeApp } from 'firebase/app';
import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { assertWritable } from '@/lib/demo';

const firebaseStorageConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_CORE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_CORE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_CORE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_CORE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_CORE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_CORE_APP_ID,
};

const firebaseStorageApp = initializeApp(firebaseStorageConfig, 'storage-app');
const storage = getStorage(firebaseStorageApp);

// Path helpers — all files live under attendify/{category}/{id}/
export const StoragePaths = {
  studentProfile: (id: string) => `attendify/students/${id}/profile.jpg`,
  studentFace:    (id: string, ts: number) => `attendify/students/${id}/faces/face_${ts}.jpg`,
  teacherProfile: (id: string) => `attendify/teachers/${id}/profile.jpg`,
  adminProfile:   (id: string) => `attendify/admin/${id}/profile.jpg`,
  other:          (path: string) => `attendify/others/${path}`,
};

export const uploadFileToFirebaseStorage = async (file: File, destinationPath: string) => {
  assertWritable();
  const storageRef = ref(storage, destinationPath);
  const uploadTask = uploadBytesResumable(storageRef, file);

  return new Promise<{ url: string; path: string }>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      () => {},
      (error) => {
        console.error('Storage upload error:', error);
        reject(error);
      },
      async () => {
        const url = await getDownloadURL(storageRef);
        resolve({ url, path: destinationPath });
      }
    );
  });
};

export const getStorageFileUrl = async (path: string) => {
  return getDownloadURL(ref(storage, path));
};

export const deleteStorageFile = async (path: string) => {
  assertWritable();
  return deleteObject(ref(storage, path));
};

/**
 * Deletes a student's extra face photo given its download URL. Only objects under
 * that student's faces/ folder in this app's bucket are touched; anything else (an
 * external URL, another bucket, another student's file) is left alone and reported
 * as 'skipped'. A file that is already gone counts as deleted.
 */
export const deleteStudentFaceImage = async (
  studentId: string,
  url: string,
): Promise<'deleted' | 'skipped'> => {
  assertWritable();
  let fileRef;
  try {
    fileRef = ref(storage, url);
  } catch {
    return 'skipped';
  }
  if (
    !studentId ||
    fileRef.bucket !== ref(storage).bucket ||
    !fileRef.fullPath.startsWith(`attendify/students/${studentId}/faces/`)
  ) {
    return 'skipped';
  }
  try {
    await deleteObject(fileRef);
  } catch (error) {
    if ((error as { code?: string })?.code !== 'storage/object-not-found') throw error;
  }
  return 'deleted';
};
