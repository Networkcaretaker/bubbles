import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { equipmentHooks } from './equipmentHooks';
import { machineService, servicingService } from '../services/machine_service';
import { withEquipment } from '../functions/machine_functions';
import type { MachineAutoRun, MachineInfo } from '../types/machine_interface';

const NONE: MachineInfo[] = [];

export const machineHooks = {
  ...createCrudHooks('machines', machineService),

  // Every machine with its equipment's type, programs… (what most screens need), sorted by name
  useInfoList() {
    const machines = machineHooks.useList();
    const { data: equipment } = equipmentHooks.useList();
    const data = useMemo(() => {
      if (!machines.data) return undefined;
      const equipmentById = new Map((equipment ?? []).map((entry) => [entry.id, entry]));
      return machines.data.map((machine) => withEquipment(machine, equipmentById));
    }, [machines.data, equipment]);
    return { ...machines, data: data ?? (machines.data ? NONE : undefined) };
  },

  // One machine with its equipment
  useInfo(id: string | undefined) {
    const machine = machineHooks.useOne(id);
    const { data: equipment } = equipmentHooks.useOne(machine.data?.equipmentId);
    const data = useMemo(
      () => (machine.data ? withEquipment(machine.data, new Map(equipment ? [[equipment.id, equipment]] : [])) : undefined),
      [machine.data, equipment],
    );
    return { ...machine, data };
  },

  // Auto Run on a washer: on (who and when) or off (null, with why)
  useSetAutoRun() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, autoRun, reason }: { id: string; autoRun: MachineAutoRun | null; reason?: string }) => machineService.setAutoRun(id, autoRun, reason),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machines'] }),
    });
  },
};

// Service visits and repairs (James, 2026-12-12)
export const servicingHooks = {
  ...createCrudHooks('machine-services', servicingService),
  useForMachine(machineId: string | undefined) {
    return useQuery({ queryKey: ['machine-services', 'machine', machineId ?? ''], queryFn: () => servicingService.getForMachine(machineId as string), enabled: Boolean(machineId) });
  },
};
