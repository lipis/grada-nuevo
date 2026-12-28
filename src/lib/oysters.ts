/**
 * The oysters of the menu, in the order of the texts: the first one lies in the
 * middle of the plate and the other six around it. The rest of each line is the
 * shape of our drawing.
 */
export const oysters = [
  {
    name: 'Gillardeau Giga',
    price: 10,
    size: 1.3,
    width: 0.74,
    depth: 0.42,
    folds: 9,
    fold: 0.05,
    rough: 0.05,
    tint: 0x8d8877,
  },
  {
    name: 'Gillardeau',
    price: 6.5,
    size: 1,
    width: 0.7,
    depth: 0.42,
    folds: 8,
    fold: 0.045,
    rough: 0.045,
    tint: 0x969080,
  },
  {
    name: 'Krystale',
    price: 6.5,
    size: 0.96,
    width: 0.74,
    depth: 0.46,
    folds: 5,
    fold: 0.02,
    rough: 0.014,
    tint: 0xb5ad9b,
  },
  {
    name: 'Utah Beach',
    price: 6.5,
    size: 1.02,
    width: 0.68,
    depth: 0.4,
    folds: 11,
    fold: 0.075,
    rough: 0.065,
    tint: 0x7f8078,
  },
  {
    name: 'Tia Maraa',
    price: 6.5,
    size: 1,
    width: 0.78,
    depth: 0.38,
    folds: 7,
    fold: 0.04,
    rough: 0.05,
    tint: 0x75806f,
  },
  {
    name: 'Louet Feisser',
    price: 7,
    size: 1.02,
    width: 0.72,
    depth: 0.44,
    folds: 9,
    fold: 0.05,
    rough: 0.04,
    tint: 0x888a7b,
  },
  {
    name: 'Josephine',
    price: 6.5,
    size: 1.04,
    width: 0.6,
    depth: 0.48,
    folds: 8,
    fold: 0.055,
    rough: 0.05,
    tint: 0x8a7f86,
  },
];

export type Oyster = (typeof oysters)[number];

export const MOST = 12;
