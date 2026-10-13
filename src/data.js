export const PAINTINGS = {
  'deheem-rijksmuseum': {
    artist: 'Jan Davidsz. de Heem',
    title: 'Stilleven met bloemen in een glazen vaas',
    date: 'ca. 1650–1683',
    museum: 'Rijksmuseum, Amsterdam',
    ratio: 3840 / 5679,
    commons: 'https://commons.wikimedia.org/wiki/File:Jan_Davidsz._de_Heem_-_Stilleven_met_bloemen_in_een_glazen_vaas_(Rijksmuseum).jpg',
  },
  'deheem-mauritshuis': {
    artist: 'Jan Davidsz. de Heem',
    title: 'Vaas met bloemen',
    date: 'ca. 1670',
    museum: 'Mauritshuis, Den Haag',
    ratio: 3840 / 5464,
    commons: 'https://commons.wikimedia.org/wiki/File:Jan_Davidsz_de_Heem_-_Vase_of_Flowers_-_1099_-_Mauritshuis.jpg',
  },
  'ruysch-mauritshuis': {
    artist: 'Rachel Ruysch',
    title: 'Vaas met bloemen',
    date: '1700',
    museum: 'Mauritshuis, Den Haag',
    ratio: 3840 / 5100,
    commons: 'https://commons.wikimedia.org/wiki/File:Rachel_Ruysch_-_Vase_with_Flowers_-_151_-_Mauritshuis.jpg',
  },
  'ruysch-stadel': {
    artist: 'Rachel Ruysch',
    title: 'Bloemen in een glazen vaas',
    date: '1698',
    museum: 'Städel Museum, Frankfurt',
    ratio: 2260 / 3022,
    commons: 'https://commons.wikimedia.org/wiki/File:Rachel_Ruysch_-_Flowers_in_a_Glass_Vase,_St%C3%A4del.jpg',
  },
}

for (const [id, p] of Object.entries(PAINTINGS)) {
  p.id = id
  p.web = `/paintings/${id}-web.jpg`
  p.hd = `/paintings/${id}-hd.jpg`
}

export const PAINTING_LIST = Object.values(PAINTINGS)
