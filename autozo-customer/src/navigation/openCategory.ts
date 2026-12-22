import { Category, DocumentCategory, Vehicle } from '../types/models';
import { RootStackParamList } from './types';

type Go = {
  navigate: <T extends 'Roadside' | 'DocumentService' | 'Category'>(
    ...to: undefined extends RootStackParamList[T]
      ? [T]
      : [T, RootStackParamList[T]]
  ) => void;
};

/** Every service opens the screen made for its kind of work. */
export function openCategory(nav: Go, c: Category, vehicle: Vehicle | null) {
  if (c.kind === 'emergency') return nav.navigate('Roadside');
  if (c.kind === 'document')
    return nav.navigate('DocumentService', {
      categoryId: c.id as DocumentCategory,
    });
  nav.navigate('Category', {
    categoryId: c.id,
    vehicle: vehicle ?? undefined,
  });
}
