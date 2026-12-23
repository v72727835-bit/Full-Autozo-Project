import React, { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Header,
  InfoBanner,
  Input,
  Screen,
  VehicleTypes,
} from '../components';
import type { ScreenProps } from '../navigation/types';
import { useRider } from '../services/session';
import { updateVehicle } from '../services/rider';
import { isValidPlate } from '../utils/validators';

export function VehicleScreen({ navigation }: ScreenProps<'Vehicle'>) {
  const [f, setF] = useState(useRider().vehicle);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const model =
    f.model.trim().length < 2 ? 'Enter the vehicle model' : undefined;
  const plate = isValidPlate(f.plate)
    ? undefined
    : 'Number plate looks like UP65 AB 1234';

  const save = async () => {
    setTried(true);
    if (model || plate) return;
    setBusy(true);
    const r = await updateVehicle(f);
    setBusy(false);
    // The new vehicle has its own papers, so that is the next thing to do.
    if (r.ok) navigation.replace('Documents');
  };

  return (
    <Screen
      header={<Header title="Vehicle" />}
      footer={<Button title="Save" onPress={save} loading={busy} />}
    >
      <InfoBanner text="For a new vehicle, add its RC and insurance on the next page." />
      <VehicleTypes value={f.type} onChange={type => setF({ ...f, type })} />
      <View>
        <Input
          label="Vehicle model"
          value={f.model}
          onChangeText={v => setF({ ...f, model: v })}
          autoCapitalize="words"
          error={tried ? model : null}
        />
        <Input
          label="Number plate"
          value={f.plate}
          onChangeText={v => setF({ ...f, plate: v.toUpperCase() })}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={14}
          error={tried ? plate : null}
        />
      </View>
    </Screen>
  );
}
