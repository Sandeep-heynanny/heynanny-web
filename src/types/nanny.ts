export type Nanny = {
  id: string;
  name: string;
  photo: string;
  rating: number;
  reviews: number;
  experienceYears: number;
  languages: string[];
};

/** A nanny placed on the map relative to the selected location. */
export type NannyMarkerData = Nanny & {
  /** Offset from the selected location, in map units. */
  dx: number;
  dy: number;
  distanceKm: number;
  availableToday: boolean;
};

export type MapLocation = {
  id: string;
  name: string;
  /** Position in the stylised map's coordinate space. */
  x: number;
  y: number;
  zoom: number;
  /** Real-world position of the area (for "use my current location"). */
  lat?: number;
  lng?: number;
};
