import { Ionicons } from '@react-native-vector-icons/ionicons/static';
import React, { useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Asset, ImagePickerResponse, launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { getErrorMessage } from '../api/client';
import { colors, radius } from '../theme';
import { HandoverProof } from '../types';

export type ProofFile = { uri: string; name: string; type: string };

/** Opens the camera; if the phone has none (or it fails), lets the person pick from the gallery instead. */
async function capture(kind: 'photo' | 'video'): Promise<Asset | null> {
  const opts = kind === 'photo'
    ? { mediaType: 'photo' as const, quality: 0.7 as const, maxWidth: 1600, maxHeight: 1600, saveToPhotos: false }
    : { mediaType: 'video' as const, videoQuality: 'low' as const, durationLimit: 30, saveToPhotos: false };
  let res: ImagePickerResponse = await launchCamera(opts);
  if (res.errorCode) res = await launchImageLibrary({ ...opts, selectionLimit: 1 });
  if (res.didCancel) return null;
  if (res.errorCode) throw new Error(res.errorMessage || 'Could not open the camera.');
  return res.assets?.[0] ?? null;
}

/**
 * Proof of handover: a Photo and a Video button at the bottom of the job, to
 * record the product being handed to the customer. Uploads go to the server
 * and show in the admin panel; the ones already sent are listed above the buttons.
 */
export function ProofBar({ proofs, upload, onUploaded, compact }: {
  proofs: HandoverProof[];
  upload: (file: ProofFile) => Promise<HandoverProof[]>;
  onUploaded: (all: HandoverProof[]) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState<'photo' | 'video' | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const take = async (kind: 'photo' | 'video') => {
    setError(''); setDone('');
    try {
      const a = await capture(kind);
      if (!a?.uri) return;
      setBusy(kind);
      const type = a.type || (kind === 'photo' ? 'image/jpeg' : 'video/mp4');
      const ext = type.includes('png') ? 'png' : type.startsWith('image') ? 'jpg' : type.includes('3gp') ? '3gp' : type.includes('quicktime') ? 'mov' : 'mp4';
      const all = await upload({ uri: a.uri, name: a.fileName || `${kind}-${Date.now()}.${ext}`, type });
      onUploaded(all);
      setDone(kind === 'photo' ? 'Photo uploaded.' : 'Video uploaded.');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const photos = proofs.filter((p) => p.kind === 'photo').length;
  const videos = proofs.length - photos;

  return (
    <View style={[st.wrap, compact && { paddingTop: 8 }]}>
      <Text style={st.title}>Handover proof · {photos} photo{photos === 1 ? '' : 's'}, {videos} video{videos === 1 ? '' : 's'}</Text>
      {compact ? null : proofs.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 6 }}>
          {proofs.map((p) => (
            <Pressable key={p.url} onPress={() => Linking.openURL(p.url)} style={st.thumb}>
              {p.kind === 'photo' ? <Image source={{ uri: p.url }} style={st.img} /> : <Ionicons name="play-circle" size={30} color={colors.primary} />}
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text style={st.hint}>Take a photo and a short video of the product with the customer.</Text>
      )}
      {error ? <Text style={st.err}>{error}</Text> : null}
      {done ? <Text style={st.ok}>{done}</Text> : null}
      <View style={st.row}>
        <Pressable style={[st.btn, busy && { opacity: 0.6 }]} disabled={!!busy} onPress={() => take('photo')} accessibilityRole="button" accessibilityLabel="Take a handover photo">
          {busy === 'photo' ? <ActivityIndicator color="#fff" /> : <Ionicons name="camera" size={20} color="#fff" />}
          <Text style={st.btnText}>{busy === 'photo' ? 'Uploading…' : 'Photo'}</Text>
        </Pressable>
        <Pressable style={[st.btn, st.btnVideo, busy && { opacity: 0.6 }]} disabled={!!busy} onPress={() => take('video')} accessibilityRole="button" accessibilityLabel="Record a handover video">
          {busy === 'video' ? <ActivityIndicator color="#fff" /> : <Ionicons name="videocam" size={20} color="#fff" />}
          <Text style={st.btnText}>{busy === 'video' ? 'Uploading…' : 'Video'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  title: { fontWeight: '800', color: colors.text, fontSize: 13.5 },
  hint: { color: colors.muted, fontSize: 12.5, marginTop: 4, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnVideo: { backgroundColor: '#0F172A' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  img: { width: 56, height: 56 },
  err: { color: colors.danger, fontSize: 12.5, marginTop: 4 },
  ok: { color: colors.success, fontSize: 12.5, marginTop: 4, fontWeight: '700' },
});
