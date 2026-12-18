// Every photo the site shows, with its credit (Creative Commons asks for one): the lake photos,
// then the cruise and theme photos. Listed on Home and on About.
import { LAKES } from '../lakes';
import { HOME_PHOTOS } from './homePhotos';
import { LAKE_PHOTOS, type LakePhotoCredit } from './lakePhotos';

// `lakeId` is null for the cruise photos: a page in another language names the lake in it.
export const PHOTO_CREDITS: { label: string; lakeId: string | null; photo: LakePhotoCredit }[] = [
  ...LAKES.filter((lake) => lake.id in LAKE_PHOTOS).map((lake) => ({ label: lake.name, lakeId: lake.id, photo: LAKE_PHOTOS[lake.id] })),
  ...Object.values(HOME_PHOTOS).map((photo) => ({ label: 'Cruises', lakeId: null, photo })),
];
