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
          "Choose “Get started” and create an account with Google, or enter your email address and a password of at least eight characters. If you sign up by email, confirm your address with the code or link sent to your inbox. Once you are signed in for the first time, your profile, wallet and order history are created automatically.",
      },
      {
        question: "How do I log in?",
        answer:
          "Open the sign-in page and continue with Google, or enter the email address and password you registered with. If your email has not been confirmed yet, the sign-in screen will tell you and you can request a new confirmation email.",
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
      {
        question: "How does AuraBoost protect customer information?",
        answer:
          "AuraBoost asks only for the details needed to run your account, deliver orders and answer support messages. Account passwords are handled by the login provider used for the site. We never ask for your social media password or two-step code. The Privacy Policy explains what is collected, why it is used and how to contact us about your data.",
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
        question: "What is drip-feed delivery?",
        answer:
          "Drip-feed delivery splits one order into smaller scheduled batches. On services that support it, tick Drip-feed delivery, choose the number of batches and the minutes between batches, and check the batch size shown before you confirm. The total quantity and price stay the same. The option is disabled for services where the supplier does not offer drip-feed.",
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
        question: "Does AuraBoost have a loyalty programme?",
        answer:
          "Yes. AuraBoost Loyalty recognises customers with membership levels from Starter to Diamond, earned badges and a membership history. Membership is based on eligible completed order spending in Naira; wallet deposits and failed, cancelled or refunded orders do not count. The programme is recognition only and does not add cash, wallet credits, free services or discounts.",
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
          "Open Wallet, enter the amount in Naira, and choose Continue to Paystack. Paystack shows the payment options enabled on its account. After payment, Paystack returns you to Wallet. Your wallet is credited only after AuraBoost verifies the payment with Paystack, and the credit appears in your transaction history. If money left your account and the credit is missing, open a support ticket with the payment reference.",
      },
      {
        question: "How does the AuraBoost wallet work?",
        answer:
          "Your wallet is the balance that pays for orders. Each order deducts its total from that balance when you confirm it. Wallet shows your balance and every credit and charge, and each order also appears under Orders with its amount. You can add funds with Paystack from Wallet.",
      },
      {
        question: "Which payment methods are supported?",
        answer:
          "Wallet funding uses Paystack. The payment options you see at checkout, such as card, bank transfer or USSD, are the ones enabled on the Paystack account. AuraBoost does not store your card details.",
      },
      {
        question: "How can I check my transaction history?",
        answer:
          "Wallet shows your balance and every wallet transaction with its date, amount, type and status. Order charges also appear in your order list, so you can reconcile both views.",
      },
      {
        question: "What happens if a payment is unsuccessful?",
        answer:
          "If a payment is declined, no balance is added. If money left your account without your wallet balance changing, contact support with the payment reference and the amount. Do not send card numbers or one-time codes.",
      },
      {
        question: "Why is my balance not updating after a transfer?",
        answer:
          "If support gave you a payment reference, keep it and share it in your ticket so the credit can be traced. Never send card numbers or one-time codes.",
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
          "Eligibility depends on the service and on what went wrong. A cancelled order, a failed delivery and a short delivery are treated differently. The Refund & Cancellation Policy sets out the categories; this answer will be expanded once the final policy is confirmed.",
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
          "AuraBoost, also called Aura Boost, is a social media marketing (SMM) panel. It brings services for several social platforms into one account: you pick a service, submit a link and quantity, pay from your wallet and follow the order from your dashboard. The official website is https://auraboost.online/.",
      },
      {
        question: "Is AuraBoost a social media marketing platform?",
        answer:
          "Yes. AuraBoost is a self-service social media marketing (SMM) panel. It is not a social network. It provides a dashboard where customers choose engagement services for platforms such as Instagram, TikTok and YouTube.",
      },
      {
        question: "How does AuraBoost work?",
        answer:
          "Create an account, choose a platform and service under New order, paste the public link the service asks for, set the quantity and confirm using your wallet balance. You can follow the order under Orders and open a support request from that order if something goes wrong.",
      },
      {
        question: "What services does AuraBoost provide?",
        answer:
          "AuraBoost lists social media engagement services such as Instagram followers, likes and views, TikTok followers and likes, YouTube views, and other services shown in the live catalogue. Each listing shows its price per 1,000, quantity limits and the link type it needs.",
      },
      {
        question: "Is AuraBoost affiliated with Instagram, TikTok or YouTube?",
        answer:
          "No. AuraBoost is an independent service. Instagram, TikTok, YouTube and other platform names belong to their owners. AuraBoost is not affiliated with, endorsed by or sponsored by those platforms.",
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
      {
        question: "Is AuraBoost available internationally?",
        answer:
          "AuraBoost is an online service. You can create an account and use the dashboard from any country where the site is available. You can add funds with Paystack from Wallet, subject to the payment methods Paystack supports for your card or bank.",
      },
    ],
  },
];
