import { z } from "zod";
import type { PublicSettings } from "@/lib/publicSettings";

export const LEGAL_MINIMUM_RETURN_DAYS = 14;
export const LEGAL_DEFAULT_EFFECTIVE_DATE = "2026-08-25";
export const LEGAL_POLICY_MIN_LENGTH = 500;
export const LEGAL_POLICY_MAX_LENGTH = 50_000;

export type LegalPolicyId = "terms" | "delivery" | "refundCancellation" | "privacy";

export interface LegalPolicyDefinition {
  id: LegalPolicyId;
  title: string;
  navigationLabel: string;
  settingKey: string;
  canonicalPath: string;
  legacyPaths: readonly string[];
  description: string;
  defaultContent: string;
}

const TERMS_DEFAULT = `## 1. About LAMPSI

These Terms of Service (the **Terms**) govern access to and use of **{{SITE_URL}}** and purchases from **{{BUSINESS_IDENTITY}}** (referred to as **LAMPSI**, **we**, **us** or **our**). LAMPSI is an online fashion retailer serving customers in Ghana. Our configured identity and customer-service details appear in the Business & Contact Information panel on this page. Any verified registration or legal-status details are displayed only when supplied by the store administrator.

By using the website or placing an order, you agree to these Terms together with our Delivery Policy, Refund & Cancellation Policy, and Privacy Policy.

## 2. Store use

You may use the website for lawful personal shopping, account management, customer support and other purposes we expressly provide. You must provide accurate information and must not interfere with site security, attempt unauthorised access, introduce malicious code, scrape private data, conduct fraudulent transactions, abuse promotions or use the website unlawfully.

## 3. Products and product information

LAMPSI sells fashion, apparel, footwear, bags, accessories and related products displayed on the website. We aim to present descriptions, sizes, colours, prices and images accurately. Colours may appear slightly different because of screen settings, lighting and photography, and measurements or fit information are guides that may vary by product.

Products are subject to availability. Adding an item to a cart does not reserve it or guarantee availability. Availability is confirmed when the order is accepted and, where payment is required before fulfilment, payment is successfully confirmed.

## 4. Prices and charges

Prices are displayed in Ghana cedis (GHS/GH₵) unless another currency is clearly stated. Before submission, checkout shows the product price, delivery charge, discounts, gift-card credit and other applicable charges so you can review the total.

LAMPSI may change prices and promotions prospectively. A later price change does not alter an order already accepted, except that we may correct an obvious pricing or technical error and contact you before fulfilment.

## 5. Orders and acceptance

Placing an order is an offer to purchase the selected products. An acknowledgement or order number confirms receipt of the request but does not by itself guarantee acceptance. We may decline or cancel an order where an item is unavailable, payment cannot be verified, the order appears fraudulent, delivery information is incomplete, or a material pricing or listing error occurred.

Unless a different delivery period is agreed with you, an electronic order will be executed within 14 days as required by applicable Ghanaian law. If goods become unavailable, we will notify you immediately. For a paid order that cannot be supplied, the affected amount will be refunded within seven days after that notice, as applicable under Ghanaian law.

## 6. Payment

Checkout currently offers Pay on Delivery. Secure online payment methods, including card or mobile money through a provider such as Paystack, apply only if they are configured and enabled later; the methods actually available are always the methods shown at checkout.

When a provider-hosted payment interface is used, the payment provider collects the credentials needed to authenticate the payment. LAMPSI does not need to receive your raw card number, CVV or mobile-money PIN. We may receive the transaction amount, status, channel, provider reference and related reconciliation or fraud-prevention information.

You are responsible for using a payment method you are authorised to use and for providing accurate billing and payment information.

## 7. Delivery and collection

Delivery or collection options, charges and estimated timelines are shown at checkout where applicable. Delivery is governed by our Delivery Policy. Provide a complete delivery address, useful landmarks and a reachable telephone number. Reasonable extra costs or delays caused by materially incorrect customer-supplied information may be charged to the customer where permitted, except when the error is ours.

## 8. Cancellations, returns and refunds

Cancellation, return, exchange and refund rights are explained in our Refund & Cancellation Policy. Subject to lawful exceptions, a customer purchasing goods through an electronic transaction may cancel within 14 days after receiving the goods without giving a reason or paying a penalty, although the direct cost of returning the goods may be the customer's responsibility. Nothing in these Terms excludes or restricts a right that cannot lawfully be excluded.

## 9. Customer accounts

If you create an account, you are responsible for protecting your login details and for activity through the account unless caused by a failure of our systems or security. Notify us promptly if you suspect unauthorised access. You must not use another person's identity or payment information without authority.

## 10. Promotions, coupons and gift cards

Promotions, discount codes, coupons and gift cards may have conditions displayed when issued or used. Coupons and gift cards may be combined when checkout permits it. They may be limited by dates, products, order values or usage rules, and may be declined or corrected when issued in error, expired or used fraudulently.

## 11. Reviews and user content

Where the website allows reviews or other submissions, do not submit unlawful, abusive, fraudulent, infringing, defamatory, misleading or malicious content. Approved review names, ratings and content may be displayed publicly. You grant LAMPSI a non-exclusive licence to display submitted public-facing content in connection with the store, subject to applicable law and our Privacy Policy.

## 12. Intellectual property

The LAMPSI name, branding, website design, graphics, text, product presentation and other site content are owned by or licensed to LAMPSI except where stated otherwise. You may use the website for personal shopping but may not copy, republish, sell or exploit protected content without permission or another lawful basis.

## 13. Service availability

We aim to keep the website available and accurate, but interruptions may occur for maintenance, updates, hosting or network failures, and circumstances outside our reasonable control. We may change or discontinue non-essential site features prospectively.

## 14. Liability and consumer rights

Nothing in these Terms excludes liability or consumer rights that cannot lawfully be excluded. To the extent permitted by law, LAMPSI is not responsible for indirect or consequential loss that was not reasonably foreseeable from our breach, or for loss caused solely by information or conduct outside our reasonable control. Our responsibility for delivery, refunds, defective goods and other consumer matters remains subject to applicable law and the policies incorporated into these Terms.

## 15. Privacy

We process personal information in accordance with our Privacy Policy and applicable Ghanaian data-protection law. Payment, delivery, hosting, communication and other service providers may process information where necessary to complete a transaction or provide requested services.

## 16. Changes to these Terms

We may update these Terms to reflect legal, operational or service changes. The current effective and last-updated dates are shown on this page. Changes apply prospectively except where the law requires otherwise or the change benefits you.

## 17. Governing law, complaints and contact

These Terms and purchases through the LAMPSI website are governed by the laws of the Republic of Ghana, subject to mandatory consumer protections. If you have a complaint, contact us using the details on this page so we can try to resolve it promptly. Nothing prevents you from exercising a right to approach a competent regulator, court or dispute-resolution body.`;

const DELIVERY_DEFAULT = `## 1. Scope

This Delivery Policy explains how **{{BUSINESS_IDENTITY}}** fulfils orders placed through **{{SITE_URL}}**. It forms part of our Terms of Service. Current customer-service and business details appear in the Business & Contact Information panel on this page.

## 2. Delivery and pickup options

Available delivery and pickup methods, their charges and estimated delivery windows are displayed at checkout before an order is placed. Options may vary by destination, product, order value, operating hours and courier availability. Where Standard Delivery, Express Delivery or Pickup is offered, the option selected at checkout is recorded on the order.

## 3. Delivery charges

The applicable delivery charge is shown before order submission. Any free-delivery threshold or promotion is applied according to the checkout rules and conditions displayed at the time. This policy does not hard-code a fee because administrators may update delivery charges.

## 4. Dispatch and delivery timing

We process accepted orders as promptly as reasonably possible. The delivery period displayed at checkout or otherwise agreed with you is the target for that order. Unless a different period is agreed, LAMPSI will execute an electronic order within 14 days in accordance with applicable Ghanaian law.

Delivery dates are estimates rather than guarantees. Weather, public holidays, courier capacity, high order volumes, address questions, recipient availability and circumstances outside our reasonable control may cause delay. We will provide updates where reasonably practicable.

## 5. Product unavailable after order

If goods are unavailable, LAMPSI will notify you immediately. If an affected order has been paid, we will refund the affected amount within seven days after that notice, as applicable under Ghanaian law.

## 6. Delivery address and contact details

Provide a complete, accurate delivery address, useful landmarks and a reachable telephone number. Contact us promptly if you notice an error. We will try to update details before dispatch but cannot guarantee a change after the parcel has left us.

## 7. Delivery attempts and failed delivery

You or an authorised recipient should be available to receive the order. Where delivery fails because the recipient cannot be reached, the address is materially incorrect or access is not reasonably possible, we may arrange redelivery or collection. A reasonable additional delivery charge may apply where incorrect customer information or recipient unavailability caused the failed attempt.

## 8. Inspection, damage and wrong goods

Inspect the package as soon as reasonably possible. If an item is missing, damaged, defective, incorrect or materially different from what was ordered, contact LAMPSI promptly with the order number and supporting information or photographs where helpful. Prompt notice helps us investigate with a courier but does not remove a statutory right.

## 9. Tracking and status updates

Where tracking is available, LAMPSI may provide a tracking number, secure order-status page, email update or transactional WhatsApp update when the service is enabled and the customer has supplied the necessary details and preference. Carrier events and estimated dates may update after a parcel has moved.

## 10. Pickup orders

Where Pickup is offered, we will notify you when the order is ready and provide current collection instructions. Do not travel to collect until you receive confirmation. Bring the order reference and any reasonable proof needed to release the order safely.

## 11. Risk and ownership

Risk of loss or damage passes in accordance with applicable law and the circumstances of delivery. Nothing in this policy limits rights relating to goods that are lost, damaged, defective or not delivered.

## 12. Contact

For delivery questions, use the support email, phone or WhatsApp details displayed on this page. Include the order number when contacting us about an existing order.`;

const REFUND_DEFAULT = `## 1. Overview

This policy explains cancellations, returns, exchanges and refunds for purchases from **{{BUSINESS_IDENTITY}}** through **{{SITE_URL}}**. It is subject to mandatory rights under Ghanaian law. Current support and return details appear in the Business & Contact Information panel on this page.

## 2. Cancelling before dispatch

To cancel before dispatch, contact us as soon as possible with the order number. Where cancellation is still operationally possible, we will cancel the order and arrange any applicable refund. If the parcel has already been dispatched, the order may need to follow the return process below.

## 3. Fourteen-day right to cancel online purchases

Subject only to exceptions permitted by applicable law, a customer who purchases goods through an electronic transaction may cancel within **14 days after receiving the goods**, without giving a reason and without paying a penalty. The customer may be responsible only for the direct cost of returning the goods where the law permits.

This right is not reduced by a shorter store-configured return period. A longer period applies if LAMPSI expressly offers one. Rights for defective, damaged, incorrect, misdescribed or undelivered goods remain available independently of a change-of-mind cancellation.

## 4. Lawful exceptions

The change-of-mind cancellation right may not apply where an exception permitted by Ghanaian law applies, including goods made to the customer's specifications, perishable goods, or goods that by their nature cannot reasonably be returned. LAMPSI will not apply a categorical restriction merely because an item is described as final sale, lacks packaging or is hygiene-sensitive; any exception or deduction must have a lawful basis and will not remove rights relating to defective, damaged, incorrect or misdescribed goods.

## 5. Care of goods and return condition

Take reasonable care of goods while they are in your possession. You may inspect an item to determine its nature, characteristics and fit. Where permitted by law, unreasonable use, alteration or damage beyond what is necessary for inspection may affect the remedy to the extent justified by the circumstances. Original accessories or packaging should be included when reasonably available, but their absence does not automatically remove a statutory right.

## 6. Incorrect, damaged or defective items

If an item is wrong, damaged or defective, contact us promptly with the order number, a description and clear photographs or other reasonable evidence where helpful. After review, the remedy may include replacement, repair where appropriate, refund or another agreed solution in accordance with applicable law. Where the error is ours or goods are defective, LAMPSI will not require you to bear a return cost that the law places on us.

## 7. Exchanges

Where stock is available, we may offer an exchange for another size, colour or product. If an exchange is unavailable or impractical, the item can be handled through the applicable refund process and you may place a new order.

## 8. How to start a cancellation or return

Signed-in customers may open an eligible order under Account → Orders and submit a cancellation or return request. Customers may also use the support email, phone or WhatsApp details on this page, including for a guest order. Provide the order number and the affected items. We will give current return or drop-off instructions where needed.

Do not send a return to an address other than the current return address or instructions confirmed by LAMPSI.

## 9. Refund timing

Once a refund is due and any required returned goods have been received or verified, LAMPSI will initiate the refund promptly. If goods are unavailable after a paid order, LAMPSI will notify the customer immediately and refund the affected amount within seven days after that notice, as applicable under Ghanaian law.

After LAMPSI initiates a refund, a bank, mobile-money operator, card network or payment provider may need additional processing time before funds appear. We will not describe that provider processing period as a delay in deciding whether a valid refund is due.

## 10. Refund method

An online-payment refund will normally be returned through the original payment method where technically available. For Pay on Delivery, or where an original-channel refund is not technically possible, we may request appropriate bank or mobile-money details to complete the refund securely. LAMPSI will never ask for a card PIN, CVV, online-banking password or mobile-money PIN to process a refund.

## 11. Delivery and return costs

For a valid change-of-mind cancellation, the customer may be responsible for the direct cost of returning the goods where permitted by law. Delivery charges and return costs for defective, damaged or incorrect goods will be handled according to applicable law and the circumstances of the order.

## 12. Fraud and abuse

We may investigate a return or refund request that appears fraudulent, manipulated or abusive. An investigation does not remove legitimate statutory consumer rights.

## 13. Contact

Use the support details displayed on this page for refund and cancellation help. Never publish sensitive payment credentials in a support message.`;

const PRIVACY_DEFAULT = `## 1. Introduction and identity

**{{BUSINESS_IDENTITY}}** (**LAMPSI**, **we**, **us** or **our**) respects privacy and is committed to handling personal data lawfully, fairly, transparently and securely. This policy explains how we collect, use, share, store and protect information when you use **{{SITE_URL}}**, create an account, place an order, contact us, subscribe to communications, use an address lookup, submit a review or otherwise interact with the store.

LAMPSI processes personal data subject to applicable Ghanaian law, including the Data Protection Act, 2012 (Act 843). Configured identity, privacy-contact and business details appear in the Business & Contact Information panel on this page. We do not claim a registration number or regulator status unless verified details are configured and displayed there.

## 2. Information we may collect

### Identity, account and contact information

- name, email address and telephone or WhatsApp number;
- delivery and billing address;
- account identifiers and password hashes or related security information;
- saved addresses, wishlist selections and communication preferences;
- an optional saved style profile, when you choose to create one, such as usual clothing and shoe sizes, preferred or avoided colours, style and coverage preferences, a typical budget range and favourite product categories.

### Order and transaction information

- products, variants, sizes, colours and quantities ordered;
- order number, delivery method, delivery instructions and status;
- discounts, coupon or gift-card information;
- payment status, amount, channel, provider reference and related reconciliation or fraud-prevention metadata.

### Payment information

The methods currently available are shown at checkout. If a provider-hosted online payment interface such as Paystack is enabled, the provider collects card, bank or mobile-money authentication credentials directly. LAMPSI does not need to receive raw card numbers, CVVs or payment PINs entered with the provider. We may receive limited transaction status and reference information needed to reconcile the order.

### Reviews, support and communications

- customer-service messages, complaints, returns and cancellation requests;
- review name, rating, title, body, fit feedback and helpful-vote information;
- public review names and approved review content, which are displayed on product pages;
- email or WhatsApp subscription, consent and unsubscribe records.

### AI Style Assistant

When the optional LAMPSI AI Style Assistant is enabled and you use it, we process the messages you send, customer-visible assistant replies, explicit styling preferences stated in that conversation, products recommended or selected, limited usage information, and any contact details you choose to provide for a human handoff. Signed-in account identity or a pseudonymous guest-session identifier may be used to keep the conversation private. Privacy-conscious funnel events may record that an assistant recommendation was shown, clicked or added to a bag, that an assisted checkout began, or that an assisted order was successfully placed. A limited marker on the order preserves aggregate attribution after the related chat reaches its retention limit; it does not change payment, fulfilment or order decisions. Secure order information is accessed only through the same authenticated or signed guest access controls used by the normal store and is not made available for unrestricted AI searching.

Signed-in customers may separately choose to create an optional saved style profile in Account. LAMPSI does not add a chat statement or an image-derived observation to that profile merely because it was mentioned or observed. You can review, change or clear the saved profile in Account. When relevant to a styling request, the saved fashion preferences may be provided to the configured AI service provider as data for that request; a preference stated for the current conversation may override the saved profile without changing it.

If you upload a styling image, LAMPSI validates it and sends it transiently to the configured AI service provider for fashion-relevant analysis and live-catalog matching. LAMPSI does not automatically save the uploaded image in its product image library or conversation database. We may retain the resulting non-sensitive clothing description, chat text and catalog recommendations, but not the raw styling image. Do not upload information you do not want processed for this request.

### Device, storage, analytics and security information

- IP address, browser or device information, request timing and security or rate-limit signals;
- essential authentication cookies and signed session identifiers;
- cart, wishlist and consent choices stored in browser local storage;
- hashed or pseudonymous identifiers used to limit duplicate review votes or abuse;
- page and action information, together with coarse country and city information supplied in request headers, used for daily aggregate store analytics;
- Google Analytics information only when the feature is configured and the visitor has granted optional analytics consent.

With optional analytics consent, LAMPSI also records limited product-interaction events (such as product views, clicks, size-finder use, shares, wishlist or bag actions and stock-notification requests) to improve recommendations and provide aggregate stock-demand guidance. We do not store a raw IP address with those events. Guest events use a pseudonymous browser-session identifier protected with a one-way keyed hash and are kept for up to 90 days. Signed-in events use a similarly protected account identifier and are kept for up to 365 days. Expired interaction rows are removed by the authenticated daily retention cleanup. Declining optional analytics prevents the browser from creating or sending this discovery identifier and these events; recommendations then use product context rather than interaction history.

## 3. How information is collected

We collect information directly when you register, order, submit a review, request an alert or contact us; automatically through necessary site technologies, logs, cookies and local storage; and from providers involved in payments, delivery, hosting, security and communications. Address suggestions typed at checkout may be sent through our server to the configured address-lookup provider, currently OpenStreetMap's Nominatim service.

## 4. Why we use personal information

We use personal information where necessary and lawful to:

- create and secure customer accounts;
- maintain carts, wishlists, customer-chosen style preferences and saved addresses;
- calculate, process and fulfil orders;
- arrange delivery or collection and provide order updates;
- reconcile payments, gift cards, refunds, disputes and fraud checks;
- respond to support, return, cancellation and complaint requests;
- provide requested AI styling, image-to-catalog matching, product support and secure read-only order assistance, and transfer a conversation to staff when requested;
- moderate and display approved reviews and count helpful votes;
- provide requested back-in-stock or subscription notices;
- send marketing only with the required consent or another lawful basis;
- maintain security, enforce limits, diagnose errors and prevent abuse;
- comply with legal, accounting, tax, payment-network and regulatory requirements;
- understand store performance through aggregate analytics and, when consented and configured, optional analytics services.

## 5. WhatsApp, email and marketing

LAMPSI may send transactional communications needed to service an order, including confirmations, delivery updates, return or refund information and important account or security notices. WhatsApp order messaging applies only when the service is enabled and the customer has supplied the necessary details and preference.

Marketing is separate from necessary transactional messages. Where consent is required, silence or a pre-selected option is not treated as consent. You may unsubscribe or withdraw marketing consent through the method in the message or by contacting us.

## 6. Sharing information

We share only information reasonably necessary with providers that help operate LAMPSI, which may include:

- payment processors such as Paystack, but only when that method is enabled and used;
- banks, card networks and mobile-money providers involved in a transaction;
- delivery and courier providers;
- hosting, database, image storage, security and rate-limiting providers;
- email, WhatsApp and customer-support providers;
- AI service providers when you choose to use the AI Style Assistant, subject to the provider configuration and applicable processing terms;
- analytics providers where configured and permitted;
- address-lookup providers when you request address suggestions;
- professional advisers, courts, regulators or authorities where lawfully required.

Providers may act on our behalf or as independent controllers depending on the service and applicable law. **We do not sell or offer to sell customer personal data.**

## 7. International processing

Some hosting, storage, payment, communication, analytics and security providers may process information outside Ghana. Where personal data is processed internationally, LAMPSI takes reasonable steps required by applicable law to use an appropriate basis and safeguards. A provider's independent service is also governed by its own privacy terms.

## 8. Data minimisation and retention

We aim to collect information that is necessary, relevant and not excessive for the stated purpose. Records are kept for periods reasonably connected to orders, accounting, tax, fraud prevention, disputes, security, consent and other legal or operational needs. Retention periods vary by record and obligation. AI conversation text and operational metadata have the retention target disclosed in the assistant interface and configured by an administrator. An automated cleanup runs daily; a conversation with an unresolved human handoff is retained until staff resolve that handoff. An optional saved style profile is separate from conversation retention and remains with the signed-in account until the customer changes or clears it, or the account is deleted. Styling-image bytes are used only for the current transient request and are not written to LAMPSI's conversation, saved style profile or product-image storage. An AI provider may apply limited service, security or abuse-monitoring retention under its contract and service terms. Other records may need to be kept longer where required for an order, complaint, legal obligation or security investigation.

## 9. Security

LAMPSI uses reasonable technical and organisational measures designed to protect personal data, including access controls, signed authentication sessions, one-way password hashing, encrypted transport, secure hosting, rate limiting and limiting administrative access according to role and need. No internet service can guarantee absolute security. Protect your password, device and payment credentials and tell us promptly about suspected account misuse.

## 10. Cookies and browser storage

Essential cookies support signed login sessions and security. Browser local storage supports carts, wishlists and the analytics-consent choice. Optional Google Analytics scripts load only when an administrator has configured the service and the visitor selects Allow analytics. Blocking essential storage may prevent parts of the store from working.

## 11. Data-protection rights

Subject to the Data Protection Act, 2012 (Act 843) and other applicable law, you may have rights to be informed, request access, request correction of inaccurate data, object to certain processing, withdraw consent where processing relies on consent, object to direct marketing, and seek other remedies available under law. We may need to verify identity before acting on a request and may retain records where a lawful obligation or basis applies.

Use the privacy contact displayed on this page to make a request. You may also have the right to complain to Ghana's Data Protection Commission.

The AI Style Assistant does not autonomously purchase products, alter payments or order status, issue refunds, or make another decision intended to have a legal or similarly significant effect. You can request human support from the assistant where the feature is available.

## 12. Children's privacy

LAMPSI is a retail store and is not intended knowingly to collect personal data from a child who cannot lawfully enter the transaction or provide valid consent without a parent or guardian. Contact us if you believe a child has provided personal data improperly so we can review the situation.

## 13. Third-party links and services

The website may link to payment pages, social networks, courier tracking, address-lookup results or other third-party services. Their independent processing is governed by their own terms and privacy policies.

## 14. Changes to this policy

We may update this policy for legal, operational or service changes. The effective and last-updated dates appear on this page. Material changes may also be communicated through the website or another appropriate channel.

## 15. Contact

Privacy questions and rights requests should be sent to **{{PRIVACY_EMAIL_OR_SUPPORT_EMAIL}}**. Other configured contact details and the current business address appear in the panel below.`;

export const LEGAL_POLICY_DEFINITIONS: readonly LegalPolicyDefinition[] = [
  {
    id: "terms",
    title: "Terms of Service",
    navigationLabel: "Terms of Service",
    settingKey: "legal_policy_terms",
    canonicalPath: "/terms",
    legacyPaths: [],
    description: "The terms governing use of the LAMPSI store, orders, payments, delivery and customer accounts.",
    defaultContent: TERMS_DEFAULT,
  },
  {
    id: "delivery",
    title: "Delivery Policy",
    navigationLabel: "Delivery Policy",
    settingKey: "legal_policy_delivery",
    canonicalPath: "/delivery-policy",
    legacyPaths: ["/shipping"],
    description: "How LAMPSI delivery, pickup, charges, timing, tracking and failed delivery are handled.",
    defaultContent: DELIVERY_DEFAULT,
  },
  {
    id: "refundCancellation",
    title: "Refund & Cancellation Policy",
    navigationLabel: "Refund & Cancellation",
    settingKey: "legal_policy_refund_cancellation",
    canonicalPath: "/refund-cancellation-policy",
    legacyPaths: ["/returns"],
    description: "Cancellation, return, exchange and refund rights for purchases from LAMPSI.",
    defaultContent: REFUND_DEFAULT,
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    navigationLabel: "Privacy Policy",
    settingKey: "legal_policy_privacy",
    canonicalPath: "/privacy-policy",
    legacyPaths: ["/privacy"],
    description: "How LAMPSI collects, uses, shares and protects customer and website information.",
    defaultContent: PRIVACY_DEFAULT,
  },
] as const;

export const LEGAL_POLICY_SETTING_KEYS = LEGAL_POLICY_DEFINITIONS.map((policy) => policy.settingKey);
export const LEGAL_CONTACT_UPDATED_SETTING_KEY = "legal_contact_updated_at";

export const LEGAL_CONTACT_KEYS = [
  "contact_email",
  "privacy_contact_email",
  "contact_phone",
  "contact_whatsapp",
  "contact_address",
  "returns_address",
  "legal_business_name",
  "legal_registration_details",
] as const;

export type LegalContactKey = (typeof LEGAL_CONTACT_KEYS)[number];
export type LegalContactSettings = Pick<PublicSettings, LegalContactKey>;

export interface LegalPolicySettingRow {
  key: string;
  value: string;
  updatedAt: Date | string;
}

export interface LegalPolicyAdminDocument {
  id: LegalPolicyId;
  title: string;
  canonicalPath: string;
  content: string;
  updatedAt: string | null;
  usingDefault: boolean;
}

const policyIdSchema = z.enum(["terms", "delivery", "refundCancellation", "privacy"]);
const rawHtmlPattern = /<\s*\/?\s*[a-z][^>]*>/i;
const forbiddenTemplateDisclaimer = new RegExp(
  ["operational", "template"].join("\\s+") + "[\\s\\S]{0,180}qualified adviser[\\s\\S]{0,180}actual business practices",
  "i"
);

export function getLegalPolicyDefinition(id: LegalPolicyId): LegalPolicyDefinition {
  const policy = LEGAL_POLICY_DEFINITIONS.find((entry) => entry.id === id);
  if (!policy) throw new Error(`Unknown legal policy: ${id}`);
  return policy;
}

export function validateLegalPolicyContent(content: string): string | null {
  const normalized = content.trim();
  if (normalized.length < LEGAL_POLICY_MIN_LENGTH) {
    return `Policy content must contain at least ${LEGAL_POLICY_MIN_LENGTH} characters.`;
  }
  if (normalized.length > LEGAL_POLICY_MAX_LENGTH) {
    return `Policy content must contain no more than ${LEGAL_POLICY_MAX_LENGTH.toLocaleString("en")} characters.`;
  }
  if (rawHtmlPattern.test(normalized)) {
    return "Raw HTML is not allowed. Use plain text and the supported Markdown headings or lists.";
  }
  if (forbiddenTemplateDisclaimer.test(normalized)) {
    return "Remove the internal template disclaimer before saving.";
  }
  if (!/^##\s+\S+/m.test(normalized)) {
    return "Add at least one section heading beginning with ##.";
  }
  return null;
}

export function prepareLegalPolicyWrite(payload: unknown):
  | { ok: true; policy: LegalPolicyDefinition; content: string }
  | { ok: false; status: 400; error: string; fieldErrors: Record<string, string> } {
  const parsed = z.object({
    policyId: policyIdSchema,
    content: z.string(),
  }).safeParse(payload);
  if (!parsed.success) {
    return { ok: false, status: 400, error: "Choose a valid policy and enter its content.", fieldErrors: { content: "Enter policy content." } };
  }
  const content = parsed.data.content.trim();
  const contentError = validateLegalPolicyContent(content);
  if (contentError) {
    return { ok: false, status: 400, error: "Please correct the policy content.", fieldErrors: { content: contentError } };
  }
  return { ok: true, policy: getLegalPolicyDefinition(parsed.data.policyId), content };
}

const singleLine = (max: number) => z.string().trim().max(max).refine((value) => !/[\r\n<>]/.test(value), "Use plain text without HTML or line breaks.");
const optionalEmail = z.string().trim().max(254).refine((value) => !value || z.string().email().safeParse(value).success, "Enter a valid email address.");

const legalContactSchema = z.object({
  contact_email: optionalEmail,
  privacy_contact_email: optionalEmail,
  contact_phone: singleLine(80),
  contact_whatsapp: singleLine(40).refine((value) => !value || /^\d{10,15}$/.test(value.replace(/\D/g, "")), "Include the country code and 10–15 digits."),
  contact_address: singleLine(500),
  returns_address: singleLine(500),
  legal_business_name: singleLine(200),
  legal_registration_details: singleLine(500),
});

export function prepareLegalContactWrite(payload: unknown):
  | { ok: true; contacts: LegalContactSettings }
  | { ok: false; status: 400; error: string; fieldErrors: Record<string, string> } {
  const parsed = legalContactSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = typeof issue.path[0] === "string" ? issue.path[0] : "_form";
      fieldErrors[key] = issue.message;
    }
    return { ok: false, status: 400, error: "Please correct the highlighted contact details.", fieldErrors };
  }
  return {
    ok: true,
    contacts: {
      ...parsed.data,
      contact_whatsapp: parsed.data.contact_whatsapp.replace(/\D/g, ""),
    },
  };
}

export function mapLegalPolicyRows(rows: readonly LegalPolicySettingRow[]): LegalPolicyAdminDocument[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return LEGAL_POLICY_DEFINITIONS.map((policy) => {
    const row = byKey.get(policy.settingKey);
    return {
      id: policy.id,
      title: policy.title,
      canonicalPath: policy.canonicalPath,
      content: row?.value.trim() || policy.defaultContent,
      updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
      usingDefault: !row?.value.trim(),
    };
  });
}

export function legalContactsFromSettings(settings: PublicSettings): LegalContactSettings {
  return Object.fromEntries(LEGAL_CONTACT_KEYS.map((key) => [key, settings[key]])) as LegalContactSettings;
}

export function resolveLegalPolicyTokens(content: string, settings: PublicSettings, siteUrl: string): string {
  const supportContact = settings.contact_email || settings.contact_phone || "the contact methods on our Contact page";
  const privacyContact = settings.privacy_contact_email || settings.contact_email || supportContact;
  const businessName = settings.legal_business_name || settings.site_name;
  const businessIdentity = settings.legal_business_name && settings.legal_business_name !== settings.site_name
    ? `${settings.legal_business_name}, trading as ${settings.site_name}`
    : settings.site_name;
  const replacements: Record<string, string> = {
    "{{SITE_NAME}}": settings.site_name,
    "{{SITE_URL}}": siteUrl,
    "{{LEGAL_BUSINESS_NAME}}": businessName,
    "{{BUSINESS_IDENTITY}}": businessIdentity,
    "{{SUPPORT_EMAIL}}": settings.contact_email || supportContact,
    "{{SUPPORT_PHONE}}": settings.contact_phone || settings.contact_whatsapp || supportContact,
    "{{BUSINESS_ADDRESS}}": settings.contact_address || settings.returns_address || "the current address provided by LAMPSI support",
    "{{PRIVACY_EMAIL_OR_SUPPORT_EMAIL}}": privacyContact,
  };
  return Object.entries(replacements).reduce(
    (resolved, [token, value]) => resolved.split(token).join(value),
    content
  );
}

export function legalReturnWindow(value: string | number | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(LEGAL_MINIMUM_RETURN_DAYS, Math.floor(parsed)) : LEGAL_MINIMUM_RETURN_DAYS;
}
