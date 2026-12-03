# Phone-only onboarding rollout

The mobile and workspace web clients use the existing OTP send, resend, login, and registration routes. The platform admin client continues to use its existing privileged sign-in. Preserve account IDs and organization memberships when linking verified phones to legacy email-only users. Have support confirm account ownership before linking a phone, then test sign-in with an existing owner and team member.

## SMS provider

Use the provider's HTTPS endpoint with a valid certificate. Configure the approved sender, principal entity and template in the existing SMS variables. Supply the 11-character SMS Retriever hash for the Android package and production signing certificate. Google Play App Signing uses the Play signing certificate. Keep the approved text and the five-minute expiry in sync.

For the Dreamz account, set `SMS_GATEWAY_URL=https://www.smsidea.co.in/smsstatuswithid.aspx` and `SMS_GATEWAY_HOST=trans.dreamztechnolgy.org`. The HTTPS URL determines which certificate is verified. The `Host` header selects the Dreamz account on the shared gateway. Sending the request to the default SMS Idea account omits that routing and can return `001` even with the correct credentials. [SMS Idea API](https://www.smsidea.co.in/SMS/DevAPI.aspx)

The December 2, 2026 live check through the local OTP endpoint returned HTTP `200` after the provider accepted the request with `000`. Handset delivery and autofill require a device check. Rotate the credentials shared in the testing example and store the replacements in the deployment secret store.

## Client checks

- Install the store-signed Android build. Request a code, confirm automatic fill, change the number, and confirm the next SMS populates the correct field. Repeat with manual entry.
- Test iOS keyboard suggestions and paste on a device. Test the web code field on the target browsers. Chrome WebOTP requires an approved origin-bound SMS template. The supplied template ends in the Android package hash.
- Confirm that the backend is deployed before rolling out the clients. The clients use the new property location catalog, Home collection summary, and food schedule routes.

[Android SMS Retriever server setup](https://developers.google.com/identity/sms-retriever/verify) · [Apple AutoFill message format](https://developer.apple.com/documentation/security/enabling-autofill-for-domain-bound-sms-codes) · [Web SMS form guidance](https://web.dev/articles/sms-otp-form/)
