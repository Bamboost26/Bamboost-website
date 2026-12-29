// What each service page says in its hero, keyed by <body data-service="…">.
//
// After editing, run `node tools/build-service-hero.js` to write it into the
// pages. EVERY SEARCH, PRICE AND RATING HERE IS ILLUSTRATIVE, not a client
// result, and the hero says so on screen. Lines marked [check] are for
// Bamboost to confirm.
//
// hero.title   the H1; the word between *stars* is the one to stress
// hero.line    the one line about the service
// hero.query   what is typed into the search bar
// hero.type    standard | map | product | listing: how a result looks
// hero.rival   the others are called this plus a letter: "Clinic A"
// hero.you     your business's result; hero.icon, the picture on the cards
module.exports = {
  'seo': {
    hero: {
      title: 'SEO Company in *Calicut*', // [check]
      line: 'We help businesses get found on Google, Google Maps and AI search, and turn those searches into calls and enquiries.',
      query: 'best bakery in calicut', // [check]
      type: 'standard',
      rival: 'Bakery',
      you: { url: 'yourbusiness.in', lines: ['Fresh cakes and bakes, made every morning.', 'Order online or visit us in Calicut.'] }, // [check]
    },
  },
  'technical-seo': {
    hero: {
      title: '*Technical* SEO', // [check]
      line: 'We fix the crawling, speed and indexing issues that hold your website back.',
      query: 'furniture shop in kochi', // [check]
      type: 'standard',
      rival: 'Furniture shop',
      you: { url: 'yourbusiness.in', lines: ['Sofas, beds and dining tables in stock.', 'Pages that open quickly on any phone.'] }, // [check]
    },
  },
  'on-page-seo': {
    hero: {
      title: '*On-page* SEO', // [check]
      line: 'We improve the content, titles and links on your pages, so they bring in steady visitors from search.',
      query: 'photographers in kozhikode', // [check]
      type: 'standard',
      rival: 'Studio',
      you: { url: 'yourbusiness.in', lines: ['See packages, dates and recent weddings.', 'Call or message us for a quote.'] }, // [check]
    },
  },
  'off-page-seo': {
    hero: {
      title: '*Off-page* SEO', // [check]
      line: 'We earn the links and mentions that show Google your website can be trusted.',
      query: 'interior designers in kochi', // [check]
      type: 'standard',
      rival: 'Design firm',
      you: { url: 'yourbusiness.in', lines: ['Homes, offices and modular kitchens.', 'Mentioned by sites people already trust.'] }, // [check]
    },
  },
  'local-seo': {
    hero: {
      title: '*Local* SEO', // [check]
      line: 'When someone nearby searches for what you offer, your business should be the first one they see.',
      query: 'dentist in kozhikode', // [check]
      type: 'standard',
      rival: 'Clinic',
      you: { url: 'Dental clinic · Kozhikode', lines: ['Open now', 'Call or get directions'] }, // [check]
    },
  },
  'ecommerce-seo': {
    hero: {
      title: '*Ecommerce* SEO', // [check]
      line: 'We bring your product and category pages to people who are ready to buy, without adding to your ad spend.',
      query: 'kerala saree online', // [check]
      type: 'product',
      rival: 'Store',
      icon: 'M5 4h14v16H5zM5 9h14M9 4v16',
      you: { url: 'Kasavu saree with blouse', price: '₹2,450', rating: '4.8' }, // [check]
      others: [['₹1,990', '4.3'], ['₹2,200', '4.1'], ['₹2,890', '4.4'], ['₹1,750', '3.9'], ['₹2,600', '4.2'], ['₹3,100', '4.0'], ['₹2,050', '3.8'], ['₹2,340', '4.1']], // [check]
    },
  },
  'real-estate-seo': {
    hero: {
      title: '*Real estate* SEO', // [check]
      line: 'We help local and NRI buyers find your projects, so site-visit enquiries come straight to you.',
      query: 'flats for sale in kozhikode', // [check]
      type: 'listing',
      rival: 'Project',
      icon: 'M5 20V4h9v16M14 9h5v11M8 8h3M8 12h3M8 16h3M3 20h18',
      you: { url: '2 and 3 BHK flats · Kozhikode', tag: 'Enquire' }, // [check]
    },
  },
  'hotel-seo': {
    hero: {
      title: 'SEO for *hotels*', // [check]
      line: 'We help guests find your hotel on Google and book with you directly.',
      query: 'resorts in wayanad with pool', // [check]
      type: 'listing',
      rival: 'Resort',
      icon: 'M3 18v-7h18v7M3 15h18M6 11V7h12v4',
      you: { url: 'Resort with pool · Wayanad', tag: 'Book direct' }, // [check]
    },
  },
  'education-seo': {
    hero: {
      title: '*Education* SEO', // [check]
      line: 'We help schools, colleges and coaching centres get found by the students and parents looking for them.',
      query: 'neet coaching in kozhikode', // [check]
      type: 'listing',
      rival: 'Coaching centre',
      icon: 'M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5',
      you: { url: 'NEET coaching · Kozhikode', tag: 'Enquire' }, // [check]
    },
  },
};
