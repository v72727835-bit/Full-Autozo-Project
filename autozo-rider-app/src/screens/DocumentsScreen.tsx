import React from 'react';
import { View } from 'react-native';
import {
  Card,
  Divider,
  DocumentRow,
  Header,
  InfoBanner,
  Screen,
  Status,
} from '../components';
import { useRider } from '../services/session';
import { uploadDocument } from '../services/rider';

export function DocumentsScreen() {
  const r = useRider();
  return (
    <Screen header={<Header title="Documents" />}>
      <InfoBanner text="Our team checks each new photo." />
      <Card>
        {r.documents.map((x, i) => (
          <View key={x.id}>
            {i ? <Divider /> : null}
            <DocumentRow
              name={x.name}
              file={x.file}
              status={<Status value={x.status} />}
              onPick={(uri, name) => uploadDocument(x.id, uri, name)}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
