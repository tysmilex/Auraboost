export type TermsSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

/**
 * AuraBoost Terms & Conditions.
 *
 * Working draft for the live platform. The wording is balanced and protective:
 * it explains what customers can expect without promising outcomes AuraBoost
 * cannot control. Have qualified legal counsel review the final text before it
 * is relied on as a binding agreement.
 */
export const TERMS_UPDATED = "20 December 2026";

export const TERMS_INTRO =
  "These Terms & Conditions govern your use of AuraBoost. They explain your account rules, how orders are charged and delivered, and how refunds are reviewed. Please read them before you place an order.";

export const TERMS_DRAFT_NOTE =
  "This is a working draft for AuraBoost. Have qualified legal counsel review the final text, and confirm the contracting entity, governing law and jurisdiction before it is relied on as a final agreement.";

export const TERMS_SECTIONS: TermsSection[] = [
  {
    heading: "Agreement and who these terms are between",
    paragraphs: [
      "By creating an AuraBoost account, accessing the service or placing an order, you agree to these Terms & Conditions, the Acceptable Use Policy, the Privacy Policy and the Refund & Cancellation Policy. If you do not agree, do not use the service.",
      "These terms are between you (the account holder) and the operator of AuraBoost, the brand under which this service is provided. Contact details for notices and support are available through the contact form and the Tickets area in your account.",
    ],
  },
  {
    heading: "Eligibility and account rules",
    bullets: [
      "You must be old enough to enter a binding contract in your country, and you must provide an email address you control.",
      "One account per person is the intended arrangement. Accounts created to abuse promotions, duplicate activity or evade restrictions may be limited or closed.",
      "You are responsible for keeping your password and sign-in method private, and for all activity that happens under your account.",
      "You must tell us promptly if you believe your account has been accessed without your permission.",
      "We never ask for your social media password, one-time codes or full card details. Do not send them to anyone who claims to act for AuraBoost.",
    ],
  },
  {
    heading: "Wallet and payments",
    paragraphs: [
      "Orders are paid from your AuraBoost wallet balance. Prices are displayed per 1,000 units in the catalogue, and the total charge is shown before you confirm an order. Your wallet balance is a prepayment for services on AuraBoost only. It is not a bank deposit, does not earn interest and cannot be transferred to another account.",
      "You can add funds with Paystack from the Wallet page. Paystack processes the payment and AuraBoost does not store your card details. Your wallet is credited only after Paystack confirms the payment. If online funding is unavailable, the Wallet page says so and support can help.",
      "You are responsible for checking that the service, link and quantity are correct before you confirm. Orders are charged at the price shown at the time of placement.",
    ],
  },
  {
    heading: "Order accuracy and your responsibilities",
    bullets: [
      "You must supply the correct, public link or username requested by the service. Orders sent to a private, deleted, misspelled or wrong link may fail and are not recoverable.",
      "Check the quantity limits and the service description before ordering. Once an order is submitted to the supplier, its link and quantity cannot be changed.",
      "Do not place a second order for the same link while a previous order is still pending or processing; duplicate active orders may be cancelled.",
      "Keep the account, post or video public and unchanged for the delivery period and any stated refill window.",
      "You are responsible for confirming that the service you choose is permitted for your use case and complies with the rules of the social platform involved.",
    ],
  },
  {
    heading: "Service delivery, estimates and provider dependency",
    paragraphs: [
      "AuraBoost routes orders to third-party suppliers and depends on the social platforms themselves. Delivery times, speeds and drop rates shown on a service are estimates supplied by the provider, not guarantees of a specific result or timeframe.",
      "Order statuses shown in your account (pending, processing, completed, partial, failed, cancelled, refunded) are the record of what happened to your order. Where a provider rejects an order, its amount is returned to your wallet under the Refund & Cancellation Policy.",
      "We do not control the algorithms, policies or enforcement actions of social platforms. A platform may remove accounts, content or engagement for its own reasons, and AuraBoost is not responsible for those platform actions.",
    ],
  },
  {
    heading: "No blanket refunds once processing starts",
    paragraphs: [
      "Once an order has started processing, the work may already be in the supplier's queue and cannot always be stopped. AuraBoost does not offer unconditional or blanket refunds for orders that have started processing, or for orders that are completed as described.",
      "Refunds are reviewed case by case against the Refund & Cancellation Policy. In general, a full refund to your wallet is considered where an order could not be started at all or the supplier rejected it, and a partial refund may be considered where delivery is materially short of the quantity ordered and the supplier cannot complete the remainder. Any partial refund is based on the undelivered portion of the order.",
      "Refunds are not normally given where: the service completed as described but did not produce the audience, sales or outcome you hoped for; the link was private, deleted, incorrect or changed after processing started; engagement dropped outside a stated refill window for a service with no refill coverage; a social platform removed the account, post or engagement; or the request is made outside a reasonable review period after completion.",
      "Approved refunds are normally returned to your AuraBoost wallet balance so the amount can be reused immediately. A refund to the original payment method is only possible where a card payment was used and the payment provider supports it.",
      "If you believe a charge is wrong, open a ticket with the order reference before contacting your bank or payment provider. Please do not raise a chargeback while a support review is open; chargebacks can delay resolution and may lead to account suspension.",
    ],
  },
  {
    heading: "Prohibited use and acceptable use",
    paragraphs: [
      "Your use of AuraBoost must comply with the Acceptable Use Policy, which forms part of these terms. It lists the content, targets and behaviour that are not permitted, including illegal activity, harassment, hate, fraud, spam, malware, privacy violations and attempts to interfere with the platform or other accounts.",
      "We may refuse, cancel or reverse an order, restrict features or close an account where we reasonably believe these terms or the Acceptable Use Policy have been breached. Where an order is cancelled for breach, a refund is not automatic.",
    ],
  },
  {
    heading: "Service availability and changes",
    paragraphs: [
      "The catalogue changes as suppliers add, update or withdraw services. AuraBoost aims to keep the catalogue accurate and does not display a service as orderable when it is inactive. We may modify, suspend or discontinue features, services or prices at any time.",
      "We aim to keep the platform available, but we do not guarantee uninterrupted or error-free access. Maintenance, provider outages, network failures or events outside our reasonable control may interrupt the service.",
    ],
  },
  {
    heading: "Limitation of liability",
    paragraphs: [
      "To the fullest extent permitted by law, AuraBoost is not liable for indirect, incidental, special or consequential loss, loss of profits, loss of data, or losses caused by a social platform's own actions, including removal of accounts, content or engagement.",
      "Our total liability for any claim connected with an order is limited to the amount you paid for that order. Nothing in these terms excludes or limits liability that cannot lawfully be excluded or limited.",
    ],
  },
  {
    heading: "Suspension and termination",
    paragraphs: [
      "You may stop using the service at any time. We may suspend or close an account for fraud, payment reversal, abuse of the platform or a breach of these terms or the Acceptable Use Policy.",
      "Where an account is closed with an unused wallet balance, the balance is reviewed under the Refund & Cancellation Policy before any refund is considered. Unused balances are not automatically refundable in cash.",
    ],
  },
  {
    heading: "Changes to these terms",
    paragraphs: [
      "We may update these terms as the platform changes. The date at the top of this page shows the current version. Where a change is material, we will describe it in the Updates area or notify you in the account. Your continued use after an update takes effect means you accept the revised terms.",
    ],
  },
  {
    heading: "Contact and legal review",
    paragraphs: [
      "Questions about these terms can be sent through the contact form or a support ticket in your account. Include the section number so the question reaches the right person.",
      "This document is a working draft prepared for AuraBoost. Before it is relied on as a final binding agreement, have qualified legal counsel review it and confirm the contracting entity, governing law, jurisdiction and any notices required in your target markets.",
    ],
  },
];
