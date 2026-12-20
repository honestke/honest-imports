/**
 * Background photography. All images are free to use under the Unsplash
 * License (checked on each photo page) and served from Unsplash's CDN.
 */
export const PHOTOS = {
  sky: {
    id: "photo-1436491865332-7a61a109cc05",
    alt: "Airliner wing above golden-hour clouds",
    by: "Ross Parmly",
    page: "https://unsplash.com/photos/aerial-photography-of-airliner-rf6ywHVkrlY",
  },
  port: {
    id: "photo-1590497008432-598f04441de8",
    alt: "Container port with cranes and stacked containers",
    by: "Timelab",
    page: "https://unsplash.com/photos/shipping-port-with-containers-and-cranes-sWOvgOOFk1g",
  },
  containers: {
    id: "photo-1605732562742-3023a888e56e",
    alt: "Stacked orange shipping containers against a blue sky",
    by: "Aron Yigin",
    page: "https://unsplash.com/photos/stacked-orange-shipping-containers-sNY6B9NsPP8",
  },
  warehouse: {
    id: "photo-1553413077-190dd305871c",
    alt: "Warehouse aisle with tall storage shelves",
    by: "Ruchindra Gunasekara",
    page: "https://unsplash.com/photos/large-warhause-GK8x_XCcDZg",
  },
  airportNight: {
    id: "photo-1520437358207-323b43b50729",
    alt: "Airliner taking off at night with landing lights on",
    by: "Josue Isai Ramos Figueroa",
    page: "https://unsplash.com/photos/airplane-taking-off-at-night-n2NBgIx3A28",
  },
} as const;

export type PhotoKey = keyof typeof PHOTOS;
export const photoUrl = (k: PhotoKey) => `https://images.unsplash.com/${PHOTOS[k].id}`;
