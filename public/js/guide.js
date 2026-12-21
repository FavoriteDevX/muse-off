/*
 * Muse Off — guide content.
 *
 * Every instruction below was checked against the official WhatsApp and Meta
 * help pages listed in `sources` on the date in `verifiedOn`. Menu labels can
 * change when the apps update: when they do, edit this file only — the UI is
 * generated from it.
 *
 * Inline markup used in strings (rendered by app.js):
 *   [[Label]]  a button or menu label exactly as it appears in the app
 *   `text`     a command or message to type
 *   {more}     the "more options" icon (three dots)
 *   {trash}    the delete icon
 *   {send}     the send icon
 *   **text**   emphasis
 *
 * A line can be a string (same on every phone) or an object
 * { android: '...', ios: '...' } when the steps differ.
 */
(function (root) {
  'use strict';

  var guide = {
    version: 1,
    verifiedOn: '2026-12-21',

    plans: [
      {
        id: 'quick',
        title: 'Turn Muse off in WhatsApp',
        tagline: 'The fastest way to stop Muse.',
        description:
          'Disconnects your WhatsApp account from Muse and removes the Muse chat. ' +
          'Your other chats are not touched.',
        minutes: 2,
        recommended: true,
        doneMessage: 'Muse is disconnected from your WhatsApp. It can no longer send or receive messages there.',
        steps: ['disconnect-whatsapp', 'delete-chat']
      },
      {
        id: 'full',
        title: 'Turn off and erase everything',
        tagline: 'Off, disconnected from your apps and wiped.',
        description:
          'Stops AI training on your Muse chats, cuts its access to your email, calendar and ' +
          'other apps, disconnects WhatsApp and permanently deletes what Muse stored.',
        minutes: 10,
        doneMessage: 'Muse is disconnected from WhatsApp and your other apps, no longer trains on your chats, and its stored data is erased.',
        steps: [
          'download-data',
          'training-off',
          'disconnect-connectors',
          'delete-logins',
          'disconnect-whatsapp',
          'delete-chat',
          'reset-muse'
        ]
      },
      {
        id: 'limit',
        title: 'Keep Muse, but lock it down',
        tagline: 'Muse stays, but asks before doing anything.',
        description:
          'For people who still want Muse: no AI training on your chats, no access to your ' +
          'other apps or saved logins, and approval required before every action.',
        minutes: 6,
        doneMessage: 'Muse no longer trains on your chats, has no access to your other apps or saved logins, and asks before every action.',
        steps: ['training-off', 'permissions-always-ask', 'disconnect-connectors', 'delete-logins']
      },
      {
        id: 'meta-ai',
        title: 'Limit Meta AI (the other assistant)',
        tagline: 'For the colorful Meta AI circle, not Muse.',
        description:
          'Meta AI is a separate assistant. Block it in sensitive chats and groups, delete its ' +
          'copy of your conversations and object to AI training where your country allows it.',
        minutes: 5,
        doneMessage: 'Meta AI is blocked in the chats you protected and its copy of your conversations is deleted.',
        steps: ['advanced-chat-privacy', 'reset-meta-ai', 'object-ai-training']
      }
    ],

    steps: {
      'disconnect-whatsapp': {
        title: 'Disconnect Muse from WhatsApp',
        summary: 'The actual off switch. Muse can no longer send or receive messages in your WhatsApp.',
        where: 'WhatsApp',
        minutes: 1,
        phoneOnly: true,
        methods: [
          {
            title: 'From the Muse chat (recommended)',
            lines: [
              'Open WhatsApp on your **primary phone**.',
              'In [[Chats]], open the chat with your Muse agent (it has the name you gave your agent).',
              "Tap the agent's picture at the top of the chat.",
              "Tap [[Disconnect from …]] (the button shows your agent's name).",
              'Tap [[Disconnect]] to confirm.'
            ]
          },
          {
            title: 'By sending a message',
            lines: [
              'Open the chat with your Muse agent in WhatsApp on your primary phone.',
              'Type the message below and tap {send}.',
              'If Muse shows a button to confirm, tap it.'
            ],
            copy: ['Disconnect my WhatsApp account', 'Unlink my WhatsApp account'],
            prefill: true
          },
          {
            title: 'From the Muse app',
            lines: [
              'Open the Muse app on your phone.',
              'Go to [[Settings]] › [[Messaging channels]] › [[WhatsApp]].',
              'Tap {more}, then tap [[Disconnect]].'
            ],
            alt: 'Or type `Disconnect my WhatsApp channel` in the Muse app chat and send it.'
          }
        ],
        check:
          'Open the Muse chat again: your old messages are still visible, but you can no longer send new ones to Muse.',
        notes: [
          'This only works on your primary phone. WhatsApp Web, Windows and Mac cannot disconnect Muse.',
          'Uninstalling the Muse app does **not** disconnect WhatsApp. Use one of the methods above.'
        ],
        limits: [
          'Your old conversation with Muse stays visible in WhatsApp and in the Muse app until you delete it.',
          'The Muse icon stays on the Chats screen. WhatsApp has no setting to hide it, but it does nothing until you tap it.'
        ],
        sources: ['wa-connect']
      },

      'delete-chat': {
        title: 'Delete the Muse chat from WhatsApp',
        summary: 'Removes the conversation with Muse from your phone.',
        where: 'WhatsApp',
        minutes: 1,
        phoneOnly: false,
        methods: [
          {
            title: 'Delete the chat',
            lines: [
              'Open WhatsApp and go to [[Chats]].',
              'Tap and hold the chat with your Muse agent.',
              { android: 'Tap {trash}, then tap [[Delete chat]].', ios: 'Tap [[Delete chat]], then tap [[Delete chat]] again to confirm.' }
            ]
          }
        ],
        check: 'The Muse chat no longer appears in your chat list.',
        notes: ['Do this **after** disconnecting. Deleting the chat alone does not turn Muse off.'],
        limits: [
          'This deletes the history on WhatsApp only. Muse keeps its own copy until you reset Muse.'
        ],
        sources: ['wa-connect']
      },

      'download-data': {
        title: 'Save a copy of your Muse data',
        summary: 'Optional. Do it before erasing if you want to keep anything Muse made for you.',
        where: 'Muse app',
        minutes: 2,
        optional: true,
        methods: [
          {
            title: 'Download your data',
            lines: [
              'Open the Muse app.',
              'Go to [[Settings]] › [[Data controls]].',
              'Tap [[Download your Muse data]].',
              'Tap [[Download]] to confirm.'
            ]
          }
        ],
        check: 'You have the copy saved on your phone or computer.',
        notes: [
          'Needs the Muse app. If you only used Muse inside WhatsApp, install the Muse app and sign in with the same Meta account.',
          'Skip this step if you do not need anything Muse created.'
        ],
        limits: [],
        sources: ['meta-data']
      },

      'training-off': {
        title: "Stop Muse chats from training Meta's AI",
        summary: 'Your conversations with Muse stop being used to improve Meta AI models, including past ones.',
        where: 'Muse app',
        minutes: 1,
        methods: [
          {
            title: 'Turn off AI training',
            lines: [
              'Open the Muse app.',
              'Go to [[Settings]] › [[Data controls]].',
              'Turn off [[Help improve our AI models]].',
              'Tap [[Turn off]] to confirm.'
            ]
          }
        ],
        check: 'The [[Help improve our AI models]] switch shows as off.',
        notes: [
          'This setting is **on** by default when you start using Muse.',
          'Meta says the change also applies to your previous interactions.',
          'Needs the Muse app, signed in with the same Meta account you use for Muse.'
        ],
        limits: ['It does not delete anything. To delete what Muse stored, reset Muse.'],
        sources: ['meta-data']
      },

      'disconnect-connectors': {
        title: "Cut Muse's access to your other apps",
        summary: 'Disconnect email, calendar, Facebook, Instagram and any other app Muse can reach.',
        where: 'WhatsApp or Muse app',
        minutes: 3,
        methods: [
          {
            title: 'In WhatsApp (while Muse is still connected)',
            lines: [
              'Open the chat with your Muse agent.',
              "Tap the agent's picture, then tap [[Connectors]].",
              'Tap each connected service and disconnect it.'
            ]
          },
          {
            title: 'In the Muse app',
            lines: [
              'Open the Muse app.',
              'Go to [[Settings]] › [[Connectors]].',
              'Disconnect every service listed as connected.'
            ]
          }
        ],
        check: 'No service is listed as connected anymore.',
        notes: [
          'Facebook, Instagram and Threads are connected **automatically** when they are in the same Accounts Center as Muse. Check them too.',
          'Apple Health, Android SMS and other device connections are removed in your phone settings, under the Muse app permissions.'
        ],
        limits: [
          'Information Muse already used may remain in its memory and chat history. Reset Muse to remove it.'
        ],
        sources: ['wa-manage', 'meta-connectors']
      },

      'delete-logins': {
        title: 'Delete logins Muse saved',
        summary: 'Muse can store website logins to act for you. Remove them.',
        where: 'WhatsApp',
        minutes: 1,
        methods: [
          {
            title: 'In WhatsApp (while Muse is still connected)',
            lines: [
              'Open the chat with your Muse agent.',
              "Tap the agent's name at the top.",
              'Tap [[Secure credentials]].',
              'Tap each saved login and delete it.'
            ]
          }
        ],
        check: 'The [[Secure credentials]] list is empty.',
        notes: ['If you never gave Muse a password, the list is already empty. Mark this step as done.'],
        limits: ['It does not change the passwords themselves. If you are worried, change them on each website.'],
        sources: ['wa-manage']
      },

      'permissions-always-ask': {
        title: 'Make Muse ask before every action',
        summary: 'Muse must get your approval before it uses your apps or visits any website.',
        where: 'Muse app',
        minutes: 2,
        methods: [
          {
            title: 'Set permissions to "Always ask"',
            lines: [
              'Open the Muse app.',
              'Go to [[Settings]] › [[Permissions]].',
              'Under [[Connectors]], choose [[Always ask]].',
              'Under [[Web access defaults]], choose [[Always ask]].',
              'Open [[Allowed websites]] and revoke any site you do not want Muse to use.'
            ]
          }
        ],
        check: 'Both settings show [[Always ask]].',
        notes: ['When Muse asks for approval, prefer [[Allow once]] or [[Deny]] over [[Always allow]].'],
        limits: ['Actions you already approved, like an email already sent, cannot be undone.'],
        sources: ['meta-approval']
      },

      'reset-muse': {
        title: 'Erase everything Muse stored',
        summary: 'Permanently deletes chat history, files, memories and active tasks.',
        where: 'Muse app',
        minutes: 2,
        danger: 'This cannot be undone. Save a copy of your data first if you need it.',
        methods: [
          {
            title: 'Reset Muse',
            lines: [
              'Open the Muse app.',
              'Go to [[Settings]] › [[Data controls]].',
              'Tap [[Reset Muse]] and follow the instructions on screen.',
              'Tap [[Reset]] to confirm.'
            ]
          }
        ],
        check: 'Muse opens as if new, with no previous chats or files.',
        notes: [
          'Needs the Muse app, signed in with the same Meta account you use for Muse.',
          'Resetting does not delete your Meta account. Deleting the Meta account in Accounts Center also deletes Muse, but it deletes everything else in that account too.'
        ],
        limits: ['It does not disconnect WhatsApp by itself. Do the disconnect step as well.'],
        sources: ['meta-data']
      },

      'advanced-chat-privacy': {
        title: 'Block Meta AI in sensitive chats and groups',
        summary: 'Stops people from using that chat with Meta AI, exporting it or auto-saving its media.',
        where: 'WhatsApp',
        minutes: 1,
        repeatable: true,
        methods: [
          {
            title: 'Turn on Advanced chat privacy',
            lines: [
              'Open the individual chat or group.',
              'Tap the chat name at the top.',
              'Tap [[Advanced chat privacy]].',
              'Turn the setting on.'
            ]
          }
        ],
        check: 'In the chat info, [[Advanced chat privacy]] shows as on.',
        notes: [
          'It is set **per chat**. Repeat it for every chat or group that matters to you.',
          'It applies to everyone in the chat, and other participants can change it too. Check it now and then.'
        ],
        limits: ['People can still take screenshots or photos of the screen.'],
        sources: ['wa-acp', 'eff-acp']
      },

      'reset-meta-ai': {
        title: "Delete Meta AI's copy of your chats",
        summary: 'Deleting the chat on your phone is not enough. A command deletes the copy Meta AI keeps.',
        where: 'WhatsApp',
        minutes: 2,
        danger: 'Deleted Meta AI chats cannot be restored.',
        methods: [
          {
            title: 'Reset with a command',
            lines: [
              'Open the chat with Meta AI.',
              'Type the command below and tap {send}.',
              'Use `/reset-ai` for this chat, or `/reset-all-ais` for every individual and group chat where you used Meta AI.'
            ],
            copy: ['/reset-all-ais', '/reset-ai']
          },
          {
            title: 'Then delete the chat from your phone',
            lines: [
              'In [[Chats]], tap and hold the chat with Meta AI.',
              { android: 'Tap {trash}, then tap [[Delete chat]].', ios: 'Tap [[Delete chat]], then confirm.' }
            ]
          }
        ],
        check: 'After you delete it, the Meta AI chat no longer appears in your chat list.',
        notes: ['Reset commands do not work in Incognito chats with Meta AI, because those are not stored.'],
        limits: ['The Meta AI button stays in WhatsApp. It cannot be removed.'],
        sources: ['wa-metaai-delete']
      },

      'object-ai-training': {
        title: 'Object to AI training on your WhatsApp data',
        summary: "Ask Meta not to use your interactions with its AI to train future models, where the law allows it.",
        where: 'Web form',
        minutes: 3,
        methods: [
          {
            title: 'Send the objection form',
            lines: [
              'Open the form below and sign in with your WhatsApp account if asked.',
              'Fill it in and submit it.',
              'Keep any confirmation Meta sends you.'
            ],
            link: { label: 'Open the WhatsApp objection form', source: 'form-objection-whatsapp' }
          },
          {
            title: 'If an AI answer showed your personal information',
            lines: ['Report it with the form for your country.'],
            links: [
              { label: 'Brazil, EU, UK and other listed countries', source: 'form-third-party-listed' },
              { label: 'All other countries', source: 'form-third-party-other' }
            ]
          }
        ],
        check: 'You saw a confirmation that the form was sent.',
        notes: [
          'Available only in certain countries. If the form says it is not available, it does not apply where you live.',
          'Your objection covers the account you are signed in to and the accounts in the same Accounts Center.'
        ],
        limits: ['For Muse, the switch in the Muse app is the direct control. See "Stop Muse chats from training Meta\'s AI".'],
        sources: ['meta-non-users']
      }
    },

    faq: [
      {
        q: 'Can I remove the Muse icon from WhatsApp?',
        a: 'No. WhatsApp has no setting to hide it. The icon does nothing until you tap it, and Muse cannot read your other chats or see your contacts unless you share them with it.',
        sources: ['wa-about', 'press-ilsole']
      },
      {
        q: 'Can I turn Muse off from WhatsApp Web or the computer app?',
        a: 'No. Connecting and disconnecting Muse only works on your primary phone. You can read this guide on a computer and follow it on your phone.',
        sources: ['wa-connect']
      },
      {
        q: 'Is Muse the same as Meta AI?',
        a: 'No. Muse is Meta\'s personal AI agent that can act for you (email, calendar, shopping, bookings). Meta AI is the older chat assistant (the colorful circle). Turning one off does not turn off the other. Use the "Limit Meta AI" plan for the second one.',
        sources: ['wa-about', 'wa-metaai-delete']
      },
      {
        q: 'If I uninstall the Muse app, is Muse off?',
        a: 'No. The connection is tied to your Meta account, not to the app. Disconnect WhatsApp with the first step of any plan.',
        sources: ['wa-connect']
      },
      {
        q: 'Will I lose my other WhatsApp chats?',
        a: 'No. Every step in this guide only affects the Muse chat, Muse\'s own data or Meta AI. Your conversations with people are not touched.',
        sources: ['wa-connect']
      },
      {
        q: 'Someone sent me a link to "activate" or "connect" Muse. Should I open it?',
        a: 'Do not open it and never share your own. WhatsApp warns that the link created to connect Muse gives full control of your agent to whoever has it.',
        sources: ['wa-manage']
      },
      {
        q: 'I never used Muse. Can it still have my information?',
        a: 'Yes, if someone who uses Muse shares it (for example by forwarding your messages or connecting a calendar with your name). Meta says it does not link that to your account. You can contact Meta through its privacy rights request channels.',
        sources: ['meta-non-users']
      },
      {
        q: 'Does this website do anything to my WhatsApp?',
        a: 'No. It only shows you where to tap. It has no access to your phone, your WhatsApp or your Meta account, and it sends nothing anywhere. Your progress is saved only in this browser.',
        sources: []
      }
    ],

    sources: {
      'wa-connect': {
        title: 'How to connect or disconnect your WhatsApp account from Muse',
        publisher: 'WhatsApp Help Center',
        url: 'https://faq.whatsapp.com/1516007700293140/'
      },
      'wa-manage': {
        title: 'How to create and manage your Muse agent through WhatsApp',
        publisher: 'WhatsApp Help Center',
        url: 'https://faq.whatsapp.com/1135041965850388/'
      },
      'wa-about': {
        title: 'About chatting with your Muse agent through WhatsApp',
        publisher: 'WhatsApp Help Center',
        url: 'https://faq.whatsapp.com/1131618509041969/'
      },
      'meta-data': {
        title: 'How to manage your Muse data',
        publisher: 'Meta Help Center',
        url: 'https://www.meta.com/help/superintelligence/2225571704857152/'
      },
      'meta-connectors': {
        title: 'How Muse works with Connectors',
        publisher: 'Meta Help Center',
        url: 'https://www.meta.com/help/superintelligence/1687253048996149/'
      },
      'meta-approval': {
        title: 'How Muse works with your guidance and approval',
        publisher: 'Meta Help Center',
        url: 'https://www.meta.com/help/superintelligence/1385290430137537/'
      },
      'meta-non-users': {
        title: "Information for people who don't use Muse",
        publisher: 'Meta Help Center',
        url: 'https://www.meta.com/help/superintelligence/4532990443643263/'
      },
      'wa-metaai-delete': {
        title: 'How to delete your chats with Meta AI',
        publisher: 'WhatsApp Help Center',
        url: 'https://faq.whatsapp.com/688464770796037/'
      },
      'wa-acp': {
        title: 'Introducing Advanced Chat Privacy',
        publisher: 'WhatsApp Blog',
        url: 'https://blog.whatsapp.com/introducing-advanced-chat-privacy'
      },
      'eff-acp': {
        title: "What WhatsApp's Advanced Chat Privacy really does",
        publisher: 'Electronic Frontier Foundation',
        url: 'https://www.eff.org/deeplinks/2025/09/what-whatsapps-advanced-chat-privacy-really-does',
        independent: true
      },
      'press-ilsole': {
        title: "Muse on WhatsApp: how Meta's AI agent works and how to disable it",
        publisher: 'Il Sole 24 Ore',
        url: 'https://en.ilsole24ore.com/art/whatsapp-how-the-meta-agent-works-how-to-disable-it-and-how-to-prevent-our-data-from-being-used-AJDxe4nC',
        independent: true
      },
      'form-objection-whatsapp': {
        title: 'Object to AI training (WhatsApp account)',
        publisher: 'Meta',
        url: 'https://www.facebook.com/help/contact/481841188140300',
        form: true
      },
      'form-third-party-listed': {
        title: 'Report personal information in an AI answer (Australia, Brazil, Ecuador, EU, Indonesia, Nigeria, Philippines, Serbia, South Africa, South Korea, Thailand, Turkey, UK)',
        publisher: 'Meta',
        url: 'https://www.facebook.com/help/contact/510058597920541',
        form: true
      },
      'form-third-party-other': {
        title: 'Report personal information in an AI answer (all other countries)',
        publisher: 'Meta',
        url: 'https://www.facebook.com/help/contact/1266025207620918',
        form: true
      }
    }
  };

  root.MuseOff = root.MuseOff || {};
  root.MuseOff.guide = guide;
  if (typeof module === 'object' && module.exports) module.exports = guide;
})(typeof globalThis !== 'undefined' ? globalThis : this);
