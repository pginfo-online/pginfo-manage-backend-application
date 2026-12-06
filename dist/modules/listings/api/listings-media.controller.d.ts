import { ListingsMediaService, type UploadedImageAsset } from '../application/listings-media.service.js';
export declare class ListingsMediaController {
    private readonly media;
    constructor(media: ListingsMediaService);
    uploadPhotos(userId: string, files: UploadedImageAsset[] | undefined): Promise<{
        items: {
            url: string;
            thumbnailUrl: string;
            publicId: string;
            bytes: number;
            format: string;
        }[];
    }>;
    uploadSinglePhoto(userId: string, file: UploadedImageAsset | undefined): Promise<{
        url: string;
        thumbnailUrl: string;
        publicId: string;
        bytes: number;
        format: string;
    }>;
}
