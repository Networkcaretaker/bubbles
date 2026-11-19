import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logoService, qrCodeService } from '../services/label_image_service';
import type { ImageUpload } from '../services/label_image_service';
import type { LabelDesign } from '../types/label_interface';
import { labelImageOf } from '../functions/label_functions';
import type { LabelImageSource } from '../functions/label_functions';

const LOGOS = ['logos'] as const;
const QR_CODES = ['qr-codes'] as const;

export const logoHooks = {
  useList() {
    return useQuery({ queryKey: LOGOS, queryFn: logoService.getAll });
  },
  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (data: { name: string } & ImageUpload) => logoService.create(data), onSuccess: () => queryClient.invalidateQueries({ queryKey: LOGOS }) });
  },
  useRename() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => logoService.rename(id, name), onSuccess: () => queryClient.invalidateQueries({ queryKey: LOGOS }) });
  },
  useReplaceImage() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: ({ id, upload }: { id: string; upload: ImageUpload }) => logoService.replaceImage(id, upload), onSuccess: () => queryClient.invalidateQueries({ queryKey: LOGOS }) });
  },
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => logoService.remove(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: LOGOS }) });
  },
};

export const qrCodeHooks = {
  useList() {
    return useQuery({ queryKey: QR_CODES, queryFn: qrCodeService.getAll });
  },
  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (data: { name: string; address: string; png: Blob }) => qrCodeService.create(data),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: QR_CODES }),
    });
  },
  useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...data }: { id: string; name: string; address: string; png?: Blob }) => qrCodeService.update(id, data),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: QR_CODES }),
    });
  },
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => qrCodeService.remove(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: QR_CODES }) });
  },
};

// An image a design can show: its name, picture and shape (height ÷ width)
export interface LabelImageChoice {
  source: LabelImageSource;
  id: string;
  name: string;
  url: string;
  aspect: number;
}

// Every logo and QR code, for choosing and showing a design's image
export function useLabelImageChoices(): { choices: LabelImageChoice[]; isLoading: boolean } {
  const logos = logoHooks.useList();
  const qrCodes = qrCodeHooks.useList();
  const choices: LabelImageChoice[] = [
    ...(logos.data ?? []).map((logo) => ({ source: 'logo' as const, id: logo.id, name: logo.name, url: logo.image.url, aspect: logo.image.heightPx / logo.image.widthPx })),
    ...(qrCodes.data ?? []).map((qr) => ({ source: 'qr' as const, id: qr.id, name: qr.name, url: qr.image.url, aspect: 1 })),
  ];
  return { choices, isLoading: logos.isLoading || qrCodes.isLoading };
}

// The design's image with its picture (`choice` is missing while loading, or if it was deleted)
export function useLabelImage(design: Pick<LabelDesign, 'logoId' | 'qrCodeId' | 'imageWidthMm'>) {
  const { choices, isLoading } = useLabelImageChoices();
  const image = labelImageOf(design);
  if (!image) return null;
  const choice = choices.find((entry) => entry.source === image.source && entry.id === image.id);
  return { ...image, choice, isLoading };
}
