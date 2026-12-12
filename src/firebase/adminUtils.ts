import { Collections } from "@/constants/constants";
import { getCollection, getDocument, addDocument, updateDocument } from "./firebaseUtils";
import { Admin, Class } from "./interfaces/user.interface";


export const getAdminById = async (adminId: string): Promise<Admin | null> => {
  try {
    const adminDoc = await getDocument(Collections.ADMINS, adminId);
    return adminDoc.data() as Admin;
  } catch (error) {
    console.error("Error fetching admin by ID:", error);
    throw error;
  }
};

export const getAllClasses = async () => {
  try {
    const classesCollection = await getCollection(Collections.CLASSES);
    return classesCollection.docs.map((doc) => ({ ...doc.data(), id: doc.id })) as Class[];
  } catch (error) {
    console.error("Error fetching all classes:", error);
    throw error;
  }
};

export const updateClass = async (classId: string, updateData: Partial<Class>): Promise<void> => {
  try {
    await updateDocument(Collections.CLASSES, classId, updateData);
  } catch (error) {
    console.error(`Error updating class ${classId}:`, error);
    throw error;
  }
};

// Add a new class
export const addClass = async (classData: Omit<Class, 'id'>): Promise<string> => {
  try {
    const docRef = await addDocument(Collections.CLASSES, classData);
    console.log(`✅ Class created successfully with ID: ${docRef.id}`);
    return docRef.id;
  } catch (error) {
    console.error("Error adding class:", error);
    throw error;
  }
};


// ---------------------------------------------------------------------------
// Self-service profile updates (ProfilePage)
// ---------------------------------------------------------------------------

export type ProfileRole = 'admin' | 'teacher' | 'student';

// Only these fields may be changed from the profile page. Identity and access
// fields (role, id, email, isActive, classes, ...) are never written from here.
export const EDITABLE_PROFILE_FIELDS = ['phone', 'additionalEmail', 'address', 'profilePictureUrl'] as const;

export type EditableProfileField = typeof EDITABLE_PROFILE_FIELDS[number];
export type EditableProfileData = Partial<Record<EditableProfileField, string>>;

const PROFILE_COLLECTIONS: Record<ProfileRole, string> = {
  admin: Collections.ADMINS,
  teacher: Collections.TEACHERS,
  student: Collections.STUDENTS,
};

/** Firestore collection that holds the profile doc for `role`, or null for an unknown role. */
export const getProfileCollection = (role: string | null | undefined): string | null =>
  role && Object.prototype.hasOwnProperty.call(PROFILE_COLLECTIONS, role)
    ? PROFILE_COLLECTIONS[role as ProfileRole]
    : null;

/**
 * Keeps only the editable profile fields that hold string values. Students may not
 * change profilePictureUrl themselves: it is their face-recognition reference.
 */
export const pickEditableProfileFields = (
  data: Record<string, unknown>,
  role?: string | null
): EditableProfileData => {
  const picked: EditableProfileData = {};
  for (const field of EDITABLE_PROFILE_FIELDS) {
    if (role === 'student' && field === 'profilePictureUrl') continue;
    const value = data[field];
    if (typeof value === 'string') picked[field] = value;
  }
  return picked;
};

/**
 * Update the signed-in user's own profile in the collection matching their role.
 * Returns the payload that was written so callers can refresh cached state.
 */
export const updateUserProfile = async (
  role: string | null | undefined,
  userId: string,
  data: Record<string, unknown>
): Promise<EditableProfileData & { updatedAt: string }> => {
  const collectionName = getProfileCollection(role);
  if (!collectionName) {
    throw new Error(`Cannot update profile for unknown role "${role}"`);
  }
  const payload = { ...pickEditableProfileFields(data, role), updatedAt: new Date().toISOString() };
  await updateDocument(collectionName, userId, payload);
  return payload;
};
