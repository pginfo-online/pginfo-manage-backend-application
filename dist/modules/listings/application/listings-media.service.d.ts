import { type StorageService } from '../../../platform/storage/storage.interface.js';
export interface UploadedImageAsset {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
    size: number;
}
export declare class ListingsMediaService {
    private readonly storage;
    constructor(storage: StorageService);
    uploadPhotos(userId: string, files: UploadedImageAsset[], folderPrefix?: string): Promise<{
        items: {
            url: string;
            thumbnailUrl: string;
            publicId: string;
            bytes: number;
            format: string;
        }[];
    }>;
}
