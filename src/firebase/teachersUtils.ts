/* eslint-disable @typescript-eslint/no-explicit-any */
import { Collections } from "@/constants/constants";
import { getCollection, getDocument, buildQuery, updateDocument, setDocument, createAuthUser } from "./firebaseUtils";
import { Class, Student, Teacher } from "./interfaces/user.interface";
import { documentId, getDocs } from "firebase/firestore";

export const getTeacherById = async (teacherId: string): Promise<Teacher | null> => {
  const teacherDoc = await getDocument(Collections.TEACHERS, teacherId);
  return (teacherDoc.data() as Teacher | undefined) ?? null;
}

export const getAllTeachers = async (): Promise<Teacher[]> => {
  const teachersCollection = await getCollection(Collections.TEACHERS);
  return teachersCollection.docs.map(doc => doc.data() as Teacher);
}

// Firestore caps 'in' filters at 30 values per query.
export const FIRESTORE_IN_LIMIT = 30;

export const chunk = <T>(items: T[], size: number = FIRESTORE_IN_LIMIT): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

const uniqueIds = (ids: (string | undefined | null)[]): string[] =>
  [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))];

/**
 * Fetch classes by Firestore document ID. Class docs do not store an `id` field,
 * so the doc id is always attached to the returned objects.
 */
export const getClassesByIds = async (classIds: string[]): Promise<Class[]> => {
  const ids = uniqueIds(classIds);
  if (ids.length === 0) return [];

  const snapshots = await Promise.all(
    chunk(ids).map((idChunk) =>
      getDocs(
        buildQuery(Collections.CLASSES, [
          // buildQuery forwards `field` to where(), which accepts a FieldPath.
          { field: documentId(), op: 'in', value: idChunk },
        ])
      )
    )
  );

  return snapshots.flatMap((snapshot) =>
    snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as Class)
  );
};

/**
 * Classes assigned to a teacher. `classes/{id}.teacherId` is the single source of truth
 * (admins set it, Firestore rules authorise attendance with it); the legacy
 * `teacher.classes[]` array drifts and is not used for membership.
 */
export const getTeacherClasses = async (teacherId: string): Promise<Class[]> => {
  if (!teacherId) return [];
  try {
    const snapshot = await getDocs(
      buildQuery(Collections.CLASSES, [{ field: 'teacherId', op: '==', value: teacherId }])
    );
    return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as Class);
  } catch (error) {
    console.error(`Error fetching classes for teacher ${teacherId}:`, error);
    return [];
  }
}

/**
 * Students taught by a teacher, derived from the teacher's classes.
 * Student.classId is the source of truth for enrolment (see dataIntegrityUtils),
 * so only students in those classes are read — never the whole collection.
 */
export const getTeacherStudents = async (classes: { id: string }[]): Promise<Student[]> => {
  const classIds = uniqueIds(classes.map(c => c.id));
  if (classIds.length === 0) return [];

  const snapshots = await Promise.all(
    chunk(classIds).map((idChunk) =>
      getDocs(buildQuery(Collections.STUDENTS, [{ field: 'classId', op: 'in', value: idChunk }]))
    )
  );

  const byId = new Map<string, Student>();
  snapshots.forEach((snapshot) =>
    snapshot.docs.forEach((doc) => byId.set(doc.id, { ...doc.data(), id: doc.id } as Student))
  );
  return [...byId.values()];
}

export const getTeacherData = async (teacherId: string) => {
  const teacher = await getTeacherById(teacherId);
  if (!teacher) return { teacher: null, classes: [] as Class[], students: [] as Student[] };
  const classes = await getTeacherClasses(teacherId);
  const students = await getTeacherStudents(classes);
  return { teacher, classes, students };
}

export const getClassById = async (classId: string): Promise<Class | null> => {
  const classDoc = await getDocument(Collections.CLASSES, classId);
  if (!classDoc.exists()) return null;
  return { ...classDoc.data(), id: classDoc.id } as Class;
}

// Add a new teacher with Firebase Authentication
export const addTeacher = async (teacherData: Partial<Teacher> & { password: string }): Promise<string> => {
  try {
    // Validate required fields for auth
    if (!teacherData.email || !teacherData.password) {
      throw new Error("Email and password are required to create a teacher account");
    }

    // Step 1: Create Firebase Authentication user via secondary app (keeps admin signed in)
    const uid = await createAuthUser(teacherData.email, teacherData.password);

    // Step 2: Prepare teacher data with the UID as the document ID — never persist the password
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pw, ...teacherDataWithoutPassword } = teacherData;
    const newTeacher = {
      ...teacherDataWithoutPassword,
      id: uid, // Use Firebase Auth UID as the teacher ID
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true,
      role: 'teacher' as const,
    };

    // Step 3: Create Firestore document with the same ID as the Auth UID
    await setDocument(Collections.TEACHERS, uid, newTeacher);

    console.log(`✅ Teacher created successfully with ID: ${uid}`);
    return uid;
  } catch (error: any) {
    console.error("Error adding teacher:", error);

    // Provide more specific error messages
    if (error?.code === 'auth/email-already-in-use') {
      throw new Error('This email is already registered');
    } else if (error?.code === 'auth/weak-password') {
      throw new Error('Password is too weak. Please use at least 6 characters');
    } else if (error?.code === 'auth/invalid-email') {
      throw new Error('Invalid email format');
    }

    throw error;
  }
};

export const updateTeacherProfile = async (
  teacherId: string,
  updateData: Partial<Teacher>
) => {
  try {
    await updateDocument(Collections.TEACHERS, teacherId, updateData);
  } catch (error) {
    console.error("Error updating teacher profile:", error);
    throw error;
  }
};
