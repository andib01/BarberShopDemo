// ---------------------------------------------------------------------------
// All visitor-facing content lives here as the initial/default data.
// The owner edits a copy of this through the admin panel. Nothing in the site
// markup is hard-coded — every text, price, photo and link comes from this shape.
// ---------------------------------------------------------------------------

export const seed = {
  salon: {
    name: 'Flash Cut',
    kicker: 'Frizerski salon',
    tagline: 'Vaš stil, naš potpis.'
  },
  accent: 'gold',
  heroImage: './images/hero.webp',
  services: [
    {
      id: 's1',
      name: 'Šišanje',
      description: '',
      price: '1200'
    },
    {
      id: 's2',
      name: 'Štucovanje brade',
      description: '',
      price: '400'
    },
    {
      id: 's3',
      name: 'Brijanje',
      description: '',
      price: '800'
    },
    {
      id: 's4',
      name: 'Feniranje',
      description: '',
      price: '900'
    },
    {
      id: 's5',
      name: 'Feniranje duge',
      description: '',
      price: '1200'
    },
    {
      id: 's6',
      name: 'Usluga farbanja',
      description: '',
      price: '700'
    },
    {
      id: 's7',
      name: 'Pranje kose',
      description: '',
      price: '450'
    }
  ],
  gallery: [
    { id: 'p1', src: './images/gallery-1.webp', alt: 'Šišanje kod frizera' },
    { id: 'p2', src: './images/gallery-2.webp', alt: 'Detalj iz salona' },
    { id: 'p3', src: './images/gallery-3.webp', alt: 'Uređivanje brade' },
    { id: 'p4', src: './images/gallery-4.webp', alt: 'Brijački alat' },
    { id: 'p5', src: './images/gallery-5.webp', alt: 'Frizerska stolica' }
  ],
  contact: {
    address: 'Njegoševa 13, Pančevo 26000',
    fiksni: '013 343 533',
    mobilni: '064 427 54 49',
    mapUrl: 'https://www.google.com/maps/place/FLASH+CUT/@44.8716289,20.6394463,17z/data=!3m1!4b1!4m6!3m5!1s0x475a7fa00547d4ab:0x30e866f91c5c733a!8m2!3d44.8716252!4d20.6440597!16s%2Fg%2F11z92cgxkw?entry=ttu&g_ep=EgoyMDI2MTEzMC4wIKXMDSoASAFQAw%3D%3D'
  },
  hours: [
    { id: 'h1', day: 'Ponedeljak', time: '10:30 – 20:00' },
    { id: 'h2', day: 'Utorak', time: '10:30 – 20:00' },
    { id: 'h3', day: 'Sreda', time: '10:30 – 20:00' },
    { id: 'h4', day: 'Četvrtak', time: '10:30 – 20:00' },
    { id: 'h5', day: 'Petak', time: '10:30 – 20:00' },
    { id: 'h6', day: 'Subota', time: '09:00 – 14:00' },
    { id: 'h7', day: 'Nedelja', time: 'Zatvoreno' }
  ],
  reviewsMeta: {
    url: 'https://www.google.com/maps/search/?api=1&query=Flash+Cut+Njego%C5%A1eva+13+Pan%C4%8Devo',
    rating: '5,0',
    count: '29'
  },
  reviews: [
    {
      id: 'r1',
      name: 'Milan Kolarski',
      text: 'Exceptional service! Very pleased with the owner 🙌'
    },
    {
      id: 'r2',
      name: 'Ђорђе Ђорђевић',
      text: 'Sjajno iskustvo! Odlično šiša žena. Sve preporuke!'
    },
    {
      id: 'r3',
      name: 'Stasia',
      text: 'Sve pohvale za salon. Veoma zadovoljna mušterija je izašla sa velikim osmehom na licu - frizura je ispala baš kako je ona zamislila. Preporuka svima koji traže profesionalnog frizera'
    },
    {
      id: 'r4',
      name: 'Marija Rakić-Lovrić',
      text: 'Odlican i brz dogovor, veoma profesionalna žena, salon odlično opremljen, atmosfera prijatna i opuštena, usluga brza, prezadovoljna sam, cena odlična.'
    },
    {
      id: 'r5',
      name: 'Mirko Mirkovski',
      text: 'Jako profesionalno šišanje. Već dvadeset godina svaki put izađem zadovoljan iz salona, moj sin nastavio istu tradiciju 😀'
    },
    {
      id: 'r6',
      name: 'Sasa Đurić',
      text: 'Odličan salon, svaka preporuka 👍🏻'
    },
    {
      id: 'r7',
      name: 'Tatjana Duric',
      text: 'Odlična frizerka, vrhunska frizura!'
    },
    {
      id: 'r8',
      name: 'Zivoslav Miloradovic',
      text: 'Preporučujem!'
    },
    {
      id: 'r9',
      name: 'Vlado Tomanicki',
      text: 'Sve tople preporuke.!!!'
    },
    {
      id: 'r10',
      name: 'Aleksandar Milojkovic',
      text: 'Saška carica!!'
    },
    {
      id: 'r11',
      name: 'zoran aleksic',
      text: 'Saška genije'
    },
    {
      id: 'r12',
      name: 'Saša Gavrilov',
      text: 'Preporučujem'
    }
  ],
  social: {
    instagram: 'https://www.instagram.com/',
    facebook: 'https://www.facebook.com/'
  },
  booking: {
    method: 'phone',
    phone: '064 427 54 49',
    viber: '064 427 54 49',
    whatsapp: '064 427 54 49',
    note: 'Odgovaramo u toku dana. Za termin istog dana najbrže je da nas pozoveš.'
  }
}
