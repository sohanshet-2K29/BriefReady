// The decisions every brief must settle. A category the request says nothing about
// is always reported as Missing, whichever analyser produced the other points.
export const CATEGORIES = [
  { id: 'type', label: 'Project type', priority: 1, ask: 'What exactly should be built (for example a website, web app or mobile app)?' },
  { id: 'goal', label: 'Purpose', priority: 2, ask: 'What is the main goal of this project, and what should it help your business do?' },
  { id: 'features', label: 'Features', priority: 1, ask: 'Which features must the first version have (for example contact form, booking or payments)?' },
  { id: 'pages', label: 'Pages / screens', priority: 1, ask: 'How many pages or screens do you need, and what should each one contain?' },
  { id: 'content', label: 'Content and images', priority: 1, ask: 'Who will provide the text, images and logo, and by when?' },
  { id: 'deadline', label: 'Deadline', priority: 1, ask: 'By which exact date do you need the finished work?' },
  { id: 'budget', label: 'Budget', priority: 2, ask: 'What budget or price range have you set aside?' },
  { id: 'design', label: 'Design style', priority: 2, ask: 'Can you share colours, a logo or two or three examples of designs you like?' },
  { id: 'acceptance', label: 'Definition of done', priority: 2, ask: 'How will you decide that the work is complete and approved?' },
  { id: 'audience', label: 'Target users', priority: 3, ask: 'Who will use it, and on which devices mostly?' },
  { id: 'platform', label: 'Platform and technology', priority: 3, ask: 'Do you need a particular platform or technology (mobile friendly, Android, WordPress and so on)?' },
  { id: 'hosting', label: 'Domain and hosting', priority: 3, ask: 'Do you already have a domain name and hosting, or should we arrange them?' },
  { id: 'maintenance', label: 'Responsibilities after delivery', priority: 3, ask: 'Who will update and maintain it after delivery?' },
];

export const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const STATUSES = ['confirmed', 'unclear', 'missing'];
export const MAX_REQUEST_LENGTH = 5000;
