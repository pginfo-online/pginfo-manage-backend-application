var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var WhatsAppHttpAdapter_1;
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
const TEMPLATE_DEFAULT_LANGUAGE = {
    rent_payment_link: 'en_US',
};
let WhatsAppHttpAdapter = WhatsAppHttpAdapter_1 = class WhatsAppHttpAdapter {
    config;
    logger = new Logger(WhatsAppHttpAdapter_1.name);
    constructor(config) {
        this.config = config;
    }
    async send(options) {
        const localNumber = options.to.trim().replace(/[\s()-]/g, '');
        const to = /^[6-9]\d{9}$/.test(localNumber)
            ? '91' + localNumber
            : localNumber.replace(/^\+/, '');
        if (!/^[1-9]\d{9,14}$/.test(to)) {
            return { success: false, error: 'Invalid WhatsApp recipient number' };
        }
        const token = this.config.get('META_WHATSAPP_ACCESS_TOKEN');
        const phoneId = this.config.get('META_WHATSAPP_PHONE_NUMBER_ID');
        if (token || phoneId) {
            if (!token || !phoneId) {
                return {
                    success: false,
                    error: 'Meta WhatsApp credentials are incomplete',
                };
            }
            const reminderTemplate = this.config.get('META_WHATSAPP_RENT_REMINDER_TEMPLATE');
            const templateName = options.templateName ??
                (options.rentReminder ? reminderTemplate : undefined);
            const language = options.templateLanguage ??
                (templateName ? TEMPLATE_DEFAULT_LANGUAGE[templateName] : undefined) ??
                this.config.get('META_WHATSAPP_TEMPLATE_LANGUAGE');
            const version = this.config.get('META_WHATSAPP_API_VERSION');
            const named = this.config.get('META_WHATSAPP_TEMPLATE_PARAMETER_FORMAT') === 'NAMED';
            if (options.rentReminder && !templateName) {
                return {
                    success: false,
                    error: 'Configure an approved WhatsApp rent reminder template',
                };
            }
            const sanitizeParam = (val) => val.replace(/\s+/g, ' ').trim() || '-';
            const templateParams = options.templateParams ??
                (options.rentReminder
                    ? {
                        resident_name: options.rentReminder.residentName,
                        outstanding_balance: options.rentReminder.balance,
                    }
                    : {});
            const parameters = options.bodyParameters
                ? options.bodyParameters.map((text) => ({
                    type: 'text',
                    text: sanitizeParam(text),
                }))
                : Object.entries(templateParams).map(([name, text]) => ({
                    type: 'text',
                    text: sanitizeParam(text),
                    ...(named ? { parameter_name: name } : {}),
                }));
            const components = [
                ...(parameters.length ? [{ type: 'body', parameters }] : []),
                ...(options.urlButtonParameter
                    ? [
                        {
                            type: 'button',
                            sub_type: 'url',
                            index: '0',
                            parameters: [
                                { type: 'text', text: options.urlButtonParameter },
                            ],
                        },
                    ]
                    : []),
            ];
            const payload = templateName
                ? {
                    type: 'template',
                    template: {
                        name: templateName,
                        language: { code: language },
                        ...(components.length ? { components } : {}),
                    },
                }
                : { type: 'text', text: { body: options.message } };
            return this.post(`https://graph.facebook.com/${version}/${phoneId}/messages`, token, { messaging_product: 'whatsapp', to, ...payload }, true);
        }
        const apiUrl = this.config.get('WHATSAPP_API_URL');
        const apiKey = this.config.get('WHATSAPP_API_KEY');
        if (apiUrl && apiKey && !apiUrl.includes('example.com')) {
            return this.post(apiUrl, apiKey, {
                to,
                message: options.message,
                template: options.templateName,
                params: options.bodyParameters ?? options.templateParams,
                language: options.templateLanguage,
                urlButtonParameter: options.urlButtonParameter,
            }, false);
        }
        return { success: false, error: 'WhatsApp provider is not configured' };
    }
    async post(url, key, payload, meta) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                signal: AbortSignal.timeout(10000),
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(payload),
            });
            if (!meta && response.ok) {
                return { success: true, messageId: `wa_${Date.now()}` };
            }
            const body = (await response.json().catch(() => null));
            if (!response.ok) {
                const code = body?.error?.code;
                const subcode = body?.error?.error_subcode;
                const detail = body?.error?.error_data?.details || body?.error?.message;
                const error = `WhatsApp provider rejected the message (HTTP ${response.status}${code ? `, code ${code}` : ''}${subcode ? `, subcode ${subcode}` : ''})`;
                this.logger.warn(detail ? `${error}: ${detail}` : error);
                return {
                    success: false,
                    error,
                    ...(response.status >= 500 ? { acceptanceUnknown: true } : {}),
                };
            }
            const messageId = body?.messages?.[0]?.id;
            return messageId
                ? { success: true, messageId }
                : {
                    success: false,
                    acceptanceUnknown: true,
                    error: 'Meta did not return a WhatsApp message ID',
                };
        }
        catch {
            this.logger.warn('WhatsApp provider request failed or timed out');
            return {
                success: false,
                acceptanceUnknown: true,
                error: 'WhatsApp provider request failed or timed out',
            };
        }
    }
};
WhatsAppHttpAdapter = WhatsAppHttpAdapter_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], WhatsAppHttpAdapter);
export { WhatsAppHttpAdapter };
//# sourceMappingURL=whatsapp.adapter.js.map