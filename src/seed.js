// ---------------------------------------------------------------------------
// All visitor-facing content lives here as the initial/default data.
// The owner edits a copy of this through the admin panel. Nothing in the site
// markup is hard-coded — every text, price, photo and link comes from this shape.
// ---------------------------------------------------------------------------

export const seed = {
  salon: {
    name: 'Frizerski salon [Ime]',
    kicker: 'Muški frizerski salon · Beograd',
    tagline: 'Precizan rez, mirna ruka i uvek tvoj stil.',
    about:
      'Mali salon u srcu grada, bez gužve i bez žurbe. Svaki termin je dovoljno dug da popričamo, procenimo šta ti stoji i uradimo posao kako treba. Dobrodošao.'
  },
  accent: 'gold',
  heroImage: '/images/hero.webp',
  services: [
    {
      id: 's1',
      name: 'Šišanje',
      description: 'Konsultacija, pranje i stilizovanje po želji.',
      price: '1.800'
    },
    {
      id: 's2',
      name: 'Šišanje + brada',
      description: 'Kompletan svež izgled u jednom terminu.',
      price: '2.500'
    },
    {
      id: 's3',
      name: 'Brijanje britvom',
      description: 'Topli peškir, pena i klasično brijanje.',
      price: '1.500'
    },
    {
      id: 's4',
      name: 'Uređivanje brade',
      description: 'Oblikovanje, konture i nega.',
      price: '1.000'
    },
    {
      id: 's5',
      name: 'Šišanje za decu',
      description: 'Za buduće frajere, do 12 godina.',
      price: '1.200'
    },
    {
      id: 's6',
      name: 'Pranje i stilizovanje',
      description: 'Brzi osvežavajući tretman.',
      price: '800'
    }
  ],
  gallery: [
    { id: 'p1', src: '/images/gallery-1.webp', alt: 'Šišanje kod frizera' },
    { id: 'p2', src: '/images/gallery-2.webp', alt: 'Detalj iz salona' },
    { id: 'p3', src: '/images/gallery-3.webp', alt: 'Uređivanje brade' },
    { id: 'p4', src: '/images/gallery-4.webp', alt: 'Brijački alat' },
    { id: 'p5', src: '/images/gallery-5.webp', alt: 'Frizerska stolica' }
  ],
  contact: {
    address: 'Bulevar kralja Aleksandra 45, Beograd',
    phone: '060 123 4567',
    email: 'kontakt@frizerskisalon.rs',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Bulevar+kralja+Aleksandra+45+Beograd'
  },
  hours: [
    { id: 'h1', day: 'Ponedeljak – Petak', time: '09:00 – 20:00' },
    { id: 'h2', day: 'Subota', time: '09:00 – 17:00' },
    { id: 'h3', day: 'Nedelja', time: 'Zatvoreno' }
  ],
  social: {
    instagram: 'https://www.instagram.com/',
    facebook: 'https://www.facebook.com/'
  },
  booking: {
    method: 'viber',
    phone: '060 123 4567',
    viber: '060 123 4567',
    whatsapp: '060 123 4567',
    note: 'Odgovaramo u toku dana. Za termin istog dana najbrže je da nas pozoveš.'
  }
}
