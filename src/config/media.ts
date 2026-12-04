/**
 * Photography used on the public pages.
 *
 * Free-to-use stock photographs (Pexels License) served from the Pexels CDN.
 * They are deliberately ordinary, real photographs of people using their
 * phones — no illustrations, no invented dashboards, no fake statistics.
 * Swap `src` for files in `public/images/` if you prefer to self-host.
 */
export type Photo = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  alt: string;
  credit: string;
};

const pexels = (id: number, width: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

export const photos = {
  hero: {
    src: pexels(6146953, 1400),
    srcSet: `${pexels(6146953, 700)} 700w, ${pexels(6146953, 1400)} 1400w`,
    width: 1400,
    height: 933,
    alt: "Three young friends smiling together while sharing something on a phone",
    credit: "Photo by Keira Burton on Pexels",
  },
  community: {
    src: pexels(6146961, 1200),
    srcSet: `${pexels(6146961, 700)} 700w, ${pexels(6146961, 1200)} 1200w`,
    width: 1200,
    height: 800,
    alt: "Three friends laughing together outdoors while looking at their phones",
    credit: "Photo by Keira Burton on Pexels",
  },
} satisfies Record<string, Photo>;
