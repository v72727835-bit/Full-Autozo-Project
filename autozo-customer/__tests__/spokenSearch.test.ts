import { spokenSearch } from '../src/utils/spokenSearch';

describe('spoken search', () => {
  it.each([
    ['ब्रेक पैड', 'brake pad'],
    ['मुझे ब्रेक पैड चाहिए', 'brake pad'],
    ['इंजन ऑयल', 'engine oil'],
    ['ए सी सर्विस', 'ac service'],
    ['गाड़ी की धुलाई', 'wash'],
    ['फ़िल्टर', 'filter'],
    ['बॉश की बैटरी', 'bosch battery'],
    ['Show me brake pads.', 'brake pad'],
    ['break pad', 'brake pad'],
    ['mujhe car battery chahiye', 'battery'],
    ['MRF tyres', 'mrf tyre'],
  ])('%s', (said, search) => {
    expect(spokenSearch(said)).toBe(search);
  });

  it('leaves out the vehicle the page already searches for', () => {
    expect(spokenSearch('Swift ka clutch', 'Maruti Swift')).toBe('clutch');
  });

  it('keeps what was said when no word is known', () => {
    expect(spokenSearch('car')).toBe('car');
    expect(spokenSearch('कुछ और')).toBe('कुछ और');
    expect(spokenSearch('0986AB1234')).toBe('0986ab1234');
  });
});
