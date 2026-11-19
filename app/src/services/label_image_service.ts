import { collection, doc, orderBy, setDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Logo, QrCode, StoredImage } from '../types/label_image_interface';
import { LOGO_TYPES, MAX_IMAGE_BYTES, MAX_QR_ADDRESS, QR_SIZE_PX, isLogoType, qrAddress } from '../functions/label_image_functions';

// Logos ('logos') and QR codes ('qr-codes') for labels. The record is in Firestore, the image in Storage:
//   logos/{logoId}-{n}.png|jpg|webp
//   qr-codes/{qrCodeId}-{n}.png
// A new image always gets a new file (then the old one is deleted), so a saved file never changes.

// An image to save: the file and its size in pixels (measured in the browser, see imageSize)
export interface ImageUpload {
  file: Blob;
  widthPx: number;
  heightPx: number;
}

const logoBase = createCrudService<Logo>('logos', { label: 'logo', sort: [orderBy('name')] });
const qrBase = createCrudService<QrCode>('qr-codes', { label: 'QR code', sort: [orderBy('name')] });

const fileId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

async function uploadImage(folder: string, recordId: string, upload: ImageUpload): Promise<StoredImage> {
  const contentType = upload.file.type || 'image/png';
  const path = `${folder}/${recordId}-${fileId()}.${LOGO_TYPES[contentType] ?? 'png'}`;
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, upload.file, { contentType, cacheControl: 'public, max-age=31536000, immutable' });
  return { path, url: await getDownloadURL(fileRef), widthPx: upload.widthPx, heightPx: upload.heightPx };
}

// Deletes files no longer used. A file already gone is fine.
async function deleteImage(image?: StoredImage) {
  if (!image?.path) return;
  try {
    await deleteObject(ref(storage, image.path));
  } catch (error) {
    if ((error as { code?: string }).code !== 'storage/object-not-found') console.error('Couldn’t delete the old image:', error);
  }
}

function checkUpload(upload: ImageUpload, allowed: (type: string) => boolean, typeMessage: string) {
  if (!allowed(upload.file.type)) throw new AppError(typeMessage, 'invalid');
  if (upload.file.size > MAX_IMAGE_BYTES) throw new AppError('The image is too big: it must be under 2 MB.', 'invalid');
  if (!(upload.widthPx > 0 && upload.heightPx > 0)) throw new AppError('That file isn’t an image the app can read.', 'invalid');
}

const checkName = (name: string, what: string) => {
  if (!name.trim()) throw new AppError(`Give the ${what} a name.`, 'invalid');
};

function checkAddress(typed: string): string {
  const address = qrAddress(typed);
  if (!address) throw new AppError('Type the address the QR code opens, e.g. lavafast.es', 'invalid');
  if (address.length > MAX_QR_ADDRESS) throw new AppError(`The address is too long for a label QR code (${MAX_QR_ADDRESS} characters at most).`, 'invalid');
  return address;
}

// A new record with its id chosen first, so its image file can be named after it
async function createRecord<T extends { id: string }>(collectionName: string, upload: ImageUpload, data: (image: StoredImage) => Omit<T, 'id' | 'timestamp' | 'createdBy'>): Promise<T> {
  const newRef = doc(collection(db, collectionName));
  return withUpload(collectionName, newRef.id, upload, async (image) => {
    const now = new Date().toISOString();
    const record = { ...data(image), id: newRef.id, timestamp: { createdAt: now, updatedAt: now }, createdBy: await currentUserStamp() } as unknown as T;
    await setDoc(newRef, record);
    return record;
  });
}

// Saves the record with its new image; if that fails the uploaded file is deleted again
async function withUpload<T>(folder: string, recordId: string, upload: ImageUpload, save: (image: StoredImage) => Promise<T>): Promise<T> {
  const image = await uploadImage(folder, recordId, upload);
  try {
    return await save(image);
  } catch (error) {
    await deleteImage(image);
    throw error;
  }
}

export const logoService = {
  getAll: logoBase.getAll,
  getOne: logoBase.getOne,

  async create(data: { name: string } & ImageUpload): Promise<Logo> {
    checkName(data.name, 'logo');
    checkUpload(data, isLogoType, 'Upload a PNG, JPEG or WebP image.');
    try {
      return await createRecord<Logo>('logos', data, (image) => ({ name: data.name.trim(), image }));
    } catch (error) {
      throw friendlyError('save the logo', error);
    }
  },

  async rename(id: string, name: string): Promise<Logo> {
    checkName(name, 'logo');
    return logoBase.update(id, { name: name.trim() });
  },

  // A new image for the logo (labels using it show the new one)
  async replaceImage(id: string, upload: ImageUpload): Promise<Logo> {
    checkUpload(upload, isLogoType, 'Upload a PNG, JPEG or WebP image.');
    const logo = await logoBase.getOne(id);
    try {
      const saved = await withUpload('logos', id, upload, (image) => logoBase.update(id, { image }));
      await deleteImage(logo.image);
      return saved;
    } catch (error) {
      throw friendlyError('replace the logo', error);
    }
  },

  // Refused while a label design uses it
  async remove(id: string): Promise<void> {
    const logo = await logoBase.getOne(id);
    await assertNotInUse(logo.name, USED_BY.logos, id, 'Choose another image on those first.');
    await logoBase.remove(id);
    await deleteImage(logo.image);
  },
};

export const qrCodeService = {
  getAll: qrBase.getAll,
  getOne: qrBase.getOne,

  // `png` is the code drawn in the browser for this address (see QrCodeForm)
  async create(data: { name: string; address: string; png: Blob }): Promise<QrCode> {
    checkName(data.name, 'QR code');
    const address = checkAddress(data.address);
    const upload = { file: data.png, widthPx: QR_SIZE_PX, heightPx: QR_SIZE_PX };
    checkUpload(upload, (type) => type === 'image/png', 'The QR code must be a PNG image.');
    try {
      return await createRecord<QrCode>('qr-codes', upload, (image) => ({ name: data.name.trim(), address, image }));
    } catch (error) {
      throw friendlyError('save the QR code', error);
    }
  },

  // A new name, and a new address (pass its `png`) when it changed
  async update(id: string, data: { name: string; address: string; png?: Blob }): Promise<QrCode> {
    checkName(data.name, 'QR code');
    const address = checkAddress(data.address);
    const qr = await qrBase.getOne(id);
    if (address === qr.address || !data.png) {
      if (address !== qr.address) throw new AppError('Make the new QR code before saving.', 'invalid');
      return qrBase.update(id, { name: data.name.trim() });
    }
    const upload = { file: data.png, widthPx: QR_SIZE_PX, heightPx: QR_SIZE_PX };
    checkUpload(upload, (type) => type === 'image/png', 'The QR code must be a PNG image.');
    try {
      const saved = await withUpload('qr-codes', id, upload, (image) => qrBase.update(id, { name: data.name.trim(), address, image }));
      await deleteImage(qr.image);
      return saved;
    } catch (error) {
      throw friendlyError('save the QR code', error);
    }
  },

  // Refused while a label design uses it
  async remove(id: string): Promise<void> {
    const qr = await qrBase.getOne(id);
    await assertNotInUse(qr.name, USED_BY['qr-codes'], id, 'Choose another image on those first.');
    await qrBase.remove(id);
    await deleteImage(qr.image);
  },
};
