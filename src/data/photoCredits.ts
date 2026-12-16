// Every photo the site shows, with its credit (Creative Commons asks for one): the lake photos,
// then the cruise and theme photos. Listed on Home and on About.
import { LAKES } from '../lakes';
import { HOME_PHOTOS } from './homePhotos';
import { LAKE_PHOTOS, type LakePhotoCredit } from './lakePhotos';

export const PHOTO_CREDITS: { label: string; photo: LakePhotoCredit }[] = [
  ...LAKES.filter((lake) => lake.id in LAKE_PHOTOS).map((lake) => ({ label: lake.name, photo: LAKE_PHOTOS[lake.id] })),
  ...Object.values(HOME_PHOTOS).map((photo) => ({ label: 'Cruises', photo })),
];
