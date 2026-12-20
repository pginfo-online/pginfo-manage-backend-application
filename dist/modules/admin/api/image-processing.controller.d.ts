import type { PlatformAdminContext } from '../domain/admin-permissions.js';
export declare class ImageProcessingController {
    private call;
    private publisher;
    publish(body: unknown, actor: PlatformAdminContext): Promise<any>;
    list(actor: PlatformAdminContext): Promise<any>;
    catalog(actor: PlatformAdminContext): Promise<any>;
    refreshCatalog(actor: PlatformAdminContext): Promise<any>;
    thumbnails(body: unknown, actor: PlatformAdminContext): Promise<any>;
    gallery(id: string, actor: PlatformAdminContext): Promise<any>;
    preview(id: string, actor: PlatformAdminContext): Promise<any>;
    command(body: unknown, actor: PlatformAdminContext): Promise<any>;
}
