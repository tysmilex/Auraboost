export type FaqItem = {
  question: string;
  answer: string;
  /** Marks an answer that still needs a confirmed business policy. */
  pending?: boolean;
};

export type FaqCategory = {
  id: string;
  title: string;
  description: string;
  items: FaqItem[];
};

const PENDING = "[Policy detail to be confirmed by AuraBoost before this answer is final.]";

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: "account",
    title: "Account & registration",
    description: "Creating your account, signing in and keeping your details current.",
    items: [
      {
        question: "How do I create an AuraBoost account?",
        answer:
          "Choose “Get started”, enter your email address and a password of at least eight characters, then confirm your email. Once you are signed in for the first time, your profile, wallet and order history are created automatically.",
      },
      {
        question: "How do I log in?",
        answer:
          "Open the sign-in page and enter the email address and password you registered with. If your email has not been confirmed yet, the sign-in screen will tell you and you can request a new confirmation email.",
      },
      {
        question: "What should I do if I forget my password?",
        answer:
          "Use “Forgot password” on the sign-in screen. You will receive a reset link at your registered email address. If the email does not arrive within a few minutes, check your spam folder before contacting support.",
      },
      {
        question: "How do I update my account information?",
        answer:
          "Open Account from your dashboard. You can update your display name and contact details there. Your email address and password are managed through the security section of the same page.",
      },
      {
        question: "Can I have more than one account?",
        answer:
          "One account per person is the intended setup. Multiple accounts used to abuse promotions or referral rewards may be restricted. If you need separate accounts for a business and personal use, contact support first.",
      },
    ],
  },
  {
    id: "orders",
    title: "Orders & services",
    description: "Finding the right service, placing an order and following its progress.",
    items: [
      {
        question: "How do I place an order?",
        answer:
          "Sign in, open New Order, choose a platform, choose a service, paste the link the service asks for, set the quantity and review the price shown before you submit. Nothing is charged until you confirm.",
      },
      {
        question: "How do I find the correct service?",
        answer:
          "Use the search box in the services list and read the service description. It names the expected link type, the minimum and maximum quantity, and the delivery information supplied by the provider. If two services look similar, the cheaper one is usually slower.",
      },
      {
        question: "How do I track my order?",
        answer:
          "Orders shows every order you have placed with its current status, quantity, charge and link. Open an order to see its full detail. Statuses update as the order moves from pending to processing to completed.",
      },
      {
        question: "What happens if my order is delayed?",
        answer:
          "Delivery speed depends on the service and the platform. If an order stays pending longer than the delivery estimate shown on the service, open a support request from that order and include the order reference.",
      },
      {
        question: "Can I cancel an order?",
        answer:
          "You can request cancellation while an order is still pending. Once processing has started the order may already be in the provider's queue and cannot always be stopped. Refund handling is described in the Refund & Cancellation Policy.",
        pending: true,
      },
      {
        question: "What should I do if an order is incomplete?",
        answer:
          "Wait until the order shows completed, then compare the delivered quantity with what you ordered. If it is short, open a support request on that order. Never place a second order for the same link while the first is still active.",
      },
      {
        question: "Do I need to give my social media password?",
        answer:
          "No. AuraBoost never needs your password. Every service works from a public link to a profile, post or video. Anyone asking for your password is not acting for us.",
      },
    ],
  },
  {
    id: "payments",
    title: "Payments & wallet",
    description: "Funding your balance and understanding transactions.",
    items: [
      {
        question: "How do I fund my account?",
        answer:
          "Your wallet balance is what pays for orders. Open Add Funds to see the funding options currently enabled for your account. Only options shown as available can be used — a method that is switched off will say so rather than failing silently.",
      },
      {
        question: "Which payment methods are supported?",
        answer:
          "Online card payment is being reconnected. Until it is switched back on, Add Funds will show that automatic funding is temporarily unavailable and point you to support for the current manual funding instructions.",
        pending: true,
      },
      {
        question: "How can I check my transaction history?",
        answer:
          "Wallet shows your balance and every wallet transaction with its date, amount, type and status. Order charges also appear in your order list, so you can reconcile both views.",
      },
      {
        question: "What happens if a payment is unsuccessful?",
        answer:
          "If a payment is declined, no balance is added. If money left your account without your wallet balance changing, contact support with the payment reference and the amount — do not send card numbers or one-time codes.",
      },
      {
        question: "Why is my balance not updating after a transfer?",
        answer:
          "Manual funding is applied by the support team once a transfer is confirmed. Keep the reference you were given and share it in your support request so the credit can be traced.",
        pending: true,
      },
    ],
  },
  {
    id: "refunds",
    title: "Refunds & complaints",
    description: "What to do when something goes wrong with an order.",
    items: [
      {
        question: "How do I request a refund?",
        answer:
          "Open the affected order and create a support request describing the problem. Include the order reference and, where useful, a screenshot. Refunds are reviewed against the Refund & Cancellation Policy.",
      },
      {
        question: "When am I eligible for a refund?",
        answer:
          "Eligibility depends on the service and on what went wrong — a cancelled order, a failed delivery or a short delivery are treated differently. The Refund & Cancellation Policy sets out the categories; this answer will be expanded once the final policy is confirmed.",
        pending: true,
      },
      {
        question: "How do I report a problem with an order?",
        answer:
          "Use the support option on the order itself so the reference is attached automatically. Describe what you expected and what happened. Support will reply in the same thread, and you can follow its status from your account.",
      },
    ],
  },
  {
    id: "general",
    title: "General questions",
    description: "What AuraBoost is, which platforms are covered and how to reach us.",
    items: [
      {
        question: "What is AuraBoost?",
        answer:
          "AuraBoost is a social media marketing panel. It brings services for several social platforms into one account: you pick a service, submit a link and quantity, pay from your wallet and follow the order from your dashboard.",
      },
      {
        question: "Which social media platforms are supported?",
        answer:
          "The platforms currently available are listed live on the services section of the home page and in your account. Availability changes as services are added or withdrawn, so the live list is the accurate one.",
      },
      {
        question: "How can I contact customer support?",
        answer:
          "Use the contact form for a general question, or open a support request from inside your account when the question relates to a specific order. Support replies appear in your account, so you always have the history.",
      },
      {
        question: "Is AuraBoost available on mobile?",
        answer:
          "Yes. The site is built to work on phones as well as desktops, including ordering, wallet and order tracking.",
      },
    ],
  },
];
