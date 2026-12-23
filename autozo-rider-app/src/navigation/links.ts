import type { LinkingOptions } from '@react-navigation/native';
import type { JobsTab, RootStackParamList } from './types';

/** Notifications open anshpath-rider:// plus the link of the alert (DutyService.kt). */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['anshpath-rider://'],
  config: {
    initialRouteName: 'Main',
    screens: {
      Main: {
        screens: {
          Home: '',
          Jobs: 'jobs',
          Earnings: 'earnings',
          Messages: 'messages',
          Profile: 'profile',
        },
      },
      Job: 'jobs/:id',
    },
  },
};

type Target =
  | { name: 'Job'; params: { id: string } }
  | {
      name: 'Main';
      params: { screen: 'Jobs' | 'Earnings' | 'Messages' | 'Profile' };
    };

/** The page for the link of an alert, or undefined when there is nothing to open. */
export function targetOf(link?: string): Target | undefined {
  const [page, id] = (link ?? '').replace(/^\//, '').split(/[/?]/);
  if (page === 'jobs' && id && !id.includes('='))
    return { name: 'Job', params: { id } };
  const screens = {
    jobs: 'Jobs',
    earnings: 'Earnings',
    messages: 'Messages',
    profile: 'Profile',
  } as const;
  const screen = screens[page as keyof typeof screens];
  return screen && { name: 'Main', params: { screen } };
}

export const tabOf = (status: string): JobsTab =>
  status === 'Offered'
    ? 'new'
    : status === 'Delivered'
    ? 'done'
    : ['Returned', 'Cancelled'].includes(status)
    ? 'failed'
    : 'active';
