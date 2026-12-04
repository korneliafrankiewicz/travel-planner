import { Text } from 'react-native';


export const router = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let params: Record<string, string | undefined> = {};

export const setParams = (next: Record<string, string | undefined>) => {
  params = next;
};

export const resetRouter = () => {
  router.push.mockClear();
  router.back.mockClear();
  router.replace.mockClear();
  router.canGoBack.mockReset().mockReturnValue(true);
  params = {};
};

const Redirect = ({ href }: { href: unknown }) => (
  <Text testID="redirect">{JSON.stringify(href)}</Text>
);

export const expoRouterModule = {
  useRouter: () => router,
  useLocalSearchParams: () => params,
  Redirect,
};
