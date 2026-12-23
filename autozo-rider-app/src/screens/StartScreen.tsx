import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText, Button, Logo } from '../components';
import { colors, spacing } from '../theme';
import { useStore } from '../store';
import { logOut, refresh } from '../services/session';

/** Shown until the first answer of the server. */
export function StartScreen() {
  const problem = useStore(s => s.problem);
  return (
    <View style={styles.page}>
      <Logo width={230} />
      {problem ? (
        <View style={styles.box}>
          <AppText color={colors.onSelected} align="center">
            {problem}
          </AppText>
          <Button title="Try again" onPress={refresh} />
          <Button title="Log out" variant="light" onPress={logOut} />
        </View>
      ) : (
        <ActivityIndicator color={colors.onSelected} size="large" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.header,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxxl,
    padding: spacing.xxl,
  },
  box: { alignSelf: 'stretch', gap: spacing.md },
});
