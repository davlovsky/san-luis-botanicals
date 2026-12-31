export interface Variant {
  label: string;
  price: string;
}

export interface Product {
  slug: string;
  name: string;
  botanical: string;
  price: string;
  description?: string;
  origin?: string;
  lot?: string;
  variants?: Variant[];
}

export interface Category {
  name: string;
  part: string;
  products: Product[];
}

export const catalog: Category[] = [
  {
    name: 'Roots',
    part: 'Root',
    products: [
      { slug: 'marshmallow-root', name: 'Marshmallow root', botanical: 'Althaea officinalis', price: '$00' },
      { slug: 'licorice-root', name: 'Licorice root', botanical: 'Glycyrrhiza glabra', price: '$00' },
      { slug: 'valerian-root', name: 'Valerian root', botanical: 'Valeriana officinalis', price: '$00' },
    ],
  },
  {
    name: 'Barks',
    part: 'Bark',
    products: [
      { slug: 'white-willow-bark', name: 'White willow bark', botanical: 'Salix alba', price: '$00' },
      { slug: 'cinnamon-bark', name: 'Cinnamon bark', botanical: 'Cinnamomum verum', price: '$00' },
      { slug: 'wild-cherry-bark', name: 'Wild cherry bark', botanical: 'Prunus serotina', price: '$00' },
    ],
  },
  {
    name: 'Vines',
    part: 'Vine',
    products: [
      { slug: 'cats-claw', name: 'Cat’s claw', botanical: 'Uncaria tomentosa', price: '$00' },
      { slug: 'passionflower', name: 'Passionflower', botanical: 'Passiflora incarnata', price: '$00' },
      { slug: 'hops', name: 'Hops', botanical: 'Humulus lupulus', price: '$00' },
    ],
  },
  {
    name: 'Resins',
    part: 'Resin',
    products: [
      { slug: 'pinon-resin', name: 'Piñon resin', botanical: 'Pinus edulis', price: '$00' },
      { slug: 'white-copal', name: 'White copal', botanical: 'Bursera bipinnata', price: '$00' },
      { slug: 'frankincense', name: 'Frankincense', botanical: 'Boswellia sacra', price: '$00' },
    ],
  },
  {
    name: 'Flowers',
    part: 'Flower',
    products: [
      { slug: 'chamomile', name: 'Chamomile', botanical: 'Matricaria chamomilla', price: '$00' },
      { slug: 'calendula', name: 'Calendula', botanical: 'Calendula officinalis', price: '$00' },
      { slug: 'lavender', name: 'Lavender', botanical: 'Lavandula angustifolia', price: '$00' },
    ],
  },
  {
    name: 'Teas',
    part: 'Leaf',
    products: [
      { slug: 'greenthread', name: 'Greenthread', botanical: 'Thelesperma megapotamicum', price: '$00' },
      { slug: 'yerba-mate', name: 'Yerba mate', botanical: 'Ilex paraguariensis', price: '$00' },
      { slug: 'rooibos', name: 'Rooibos', botanical: 'Aspalathus linearis', price: '$00' },
    ],
  },
];