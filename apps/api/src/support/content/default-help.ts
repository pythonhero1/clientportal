/** Starter help articles, added once to a new portal. Stephen can edit or remove them in the admin. */
export const DEFAULT_HELP: Array<{
  name: string;
  slug: string;
  description: string;
  articles: Array<{ title: string; slug: string; excerpt: string; content: string }>;
}> = [
  {
    name: 'Getting started',
    slug: 'getting-started',
    description: 'Your first days in the portal.',
    articles: [
      {
        title: 'How the portal works',
        slug: 'how-the-portal-works',
        excerpt: 'A quick tour of everything in one place.',
        content: `Your portal keeps everything about your project in one private place.

• Overview: where your project is right now and what's next.
• Projects: milestones, your website links and progress.
• Files & feedback: links to your shared folders, plus anything Stephen sends for review.
• Messages: talk to Stephen directly. Messages arrive instantly.
• Meetings: book a call at a time that suits you.
• Invoices: see what's due and how to pay.

You'll get an email and a notification whenever something needs you, so you don't need to keep checking.`,
      },
      {
        title: 'What happens after I sign up?',
        slug: 'after-sign-up',
        excerpt: 'Approval, onboarding and kickoff.',
        content: `1. Stephen approves your account. You'll get an email when it's ready.
2. Stephen sets up your project.
3. You complete the onboarding steps: a short questionnaire, sharing your files and booking a kickoff call. Steps tick themselves off as you go.
4. Stephen confirms kickoff and work begins.

If anything is unclear, send a message. There are no silly questions.`,
      },
    ],
  },
  {
    name: 'Files & feedback',
    slug: 'files-feedback',
    description: 'Sharing files and reviewing work.',
    articles: [
      {
        title: 'How do I share my files?',
        slug: 'share-files',
        excerpt: 'Use Google Drive, Dropbox or any drive you like.',
        content: `Upload your files to any online drive you already use (Google Drive, Dropbox, OneDrive, iCloud, WeTransfer and so on), then add the link in the portal.

1. Put your files in a folder on your drive.
2. Set sharing so "anyone with the link can view". On Google Drive: Share › General access › Anyone with the link.
3. Copy the link.
4. In the portal, open Files & feedback (or your project) and choose "Add link". Pick a type, such as Brand assets or Content & copy, and paste the link.

Stephen gets notified straight away. You can remove links you added at any time.`,
      },
      {
        title: 'How do reviews and approvals work?',
        slug: 'reviews-approvals',
        excerpt: 'Leave feedback, request changes or approve.',
        content: `When a design or milestone is ready, Stephen shares it for review and you get a notification.

Open it, then either approve it or leave clear feedback on what to change. Specific notes ("make the header logo larger", "use the second photo") help changes happen faster.

Approving a milestone lets the next stage begin.`,
      },
    ],
  },
  {
    name: 'Billing & payments',
    slug: 'billing-payments',
    description: 'Invoices and paying by bank transfer.',
    articles: [
      {
        title: 'How do I pay an invoice?',
        slug: 'pay-invoice',
        excerpt: 'Pay by bank transfer, then let Stephen know.',
        content: `1. Open Invoices and choose the invoice.
2. Select "Pay by bank transfer" to see the account details. Use the invoice number as your payment reference.
3. After you've sent the money, select "I've paid" and enter the amount, the date and (if you like) a link to your receipt.

Stephen confirms the payment once it arrives, and you get a notification. Paying in parts is fine: the invoice shows what's left to pay.`,
      },
      {
        title: 'Why is my payment still "waiting for confirmation"?',
        slug: 'payment-pending',
        excerpt: 'Bank transfers can take a little time.',
        content: `International and some local transfers can take 1–3 working days to arrive. Stephen confirms your payment as soon as it shows in his account.

If it has been longer than that, send Stephen a message with the date and reference you used.`,
      },
    ],
  },
  {
    name: 'Calls & account',
    slug: 'calls-account',
    description: 'Meetings, notifications and your account.',
    articles: [
      {
        title: 'How do I book, move or cancel a call?',
        slug: 'book-call',
        excerpt: 'Pick a time that suits you.',
        content: `Go to Meetings and choose "Book a call". Pick a time that suits you; times are shown in your own time zone.

You'll get a confirmation email with the video link. To reschedule or cancel, use the links in that email or the call details in Meetings.`,
      },
      {
        title: 'Choosing which emails and alerts you get',
        slug: 'notification-settings',
        excerpt: 'Turn emails and browser alerts on or off.',
        content: `Open Profile & security and scroll to Notification preferences. You can choose what you hear about in the portal, by email and as browser alerts.

Important account emails (such as your account being approved) are always sent.`,
      },
      {
        title: 'Keeping your account safe',
        slug: 'account-security',
        excerpt: 'Passwords, two-step sign-in and sharing access.',
        content: `• Turn on two-step sign-in from Profile & security › Manage credentials.
• Never send passwords in messages. If Stephen needs access to your domain, hosting or social accounts, invite him as a user, or send details through a one-time link such as Bitwarden Send.
• If you notice anything unusual, message Stephen straight away.`,
      },
    ],
  },
];
