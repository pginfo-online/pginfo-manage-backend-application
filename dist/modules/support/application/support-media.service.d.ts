import { type StorageService } from '../../../platform/storage/index.js';
export interface SupportUpload {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
}
export declare const supportImageLimit: number;
export declare const supportVideoLimit: number;
export declare function imageFormat(file: SupportUpload): "jpg" | "png" | "webp";
export declare class SupportMediaService {
    private readonly storage;
    private readonly logger;
    constructor(storage: StorageService);
    uploadImage(userId: string, file: SupportUpload): Promise<{
        storageId: string;
        filename: string;
        format: string;
        contentType: string;
        bytes: number;
    }>;
    uploadVideo(actorId: string, file: SupportUpload): Promise<{
        storageId: string;
        videoUrl: string;
        thumbnailUrl: string;
    }>;
    downloadImage(storageId: string, format: string): Promise<string>;
    cleanup(storageId: string | null | undefined, authenticated: boolean): Promise<void>;
}
export declare function youtubeThumbnail(videoUrl: string): string | null;
