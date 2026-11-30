import { useMemo } from "react";
import { useAppDispatch } from "./useAppDispatch";
import * as auth from "../redux/thunks/authThunks";
import * as shipments from "../redux/thunks/shipmentThunks";
import * as fleet from "../redux/thunks/fleetThunks";
import { searchLocations, calculateRoute } from "../redux/thunks/journeyThunks";
import type { IPlace } from "../types/interface/IPlace";

export function useAuthWorkflows() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      register: (arg: Parameters<typeof auth.registerUser>[0]) =>
        dispatch(auth.registerUser(arg)).unwrap(),
      login: (arg: Parameters<typeof auth.loginUser>[0]) =>
        dispatch(auth.loginUser(arg)).unwrap(),
      verify: (arg: Parameters<typeof auth.verifyEmail>[0]) =>
        dispatch(auth.verifyEmail(arg)).unwrap(),
      resend: (arg: Parameters<typeof auth.resendVerificationOtp>[0]) =>
        dispatch(auth.resendVerificationOtp(arg)).unwrap(),
      forgot: (arg: Parameters<typeof auth.requestPasswordReset>[0]) =>
        dispatch(auth.requestPasswordReset(arg)).unwrap(),
      reset: (arg: Parameters<typeof auth.resetPassword>[0]) =>
        dispatch(auth.resetPassword(arg)).unwrap(),
      logout: () => dispatch(auth.logoutUser()).unwrap(),
      me: () => dispatch(auth.fetchCurrentUser()).unwrap(),
    }),
    [dispatch],
  );
}

export function useShipmentWorkflows() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      updateProfile: (
        arg: Parameters<typeof shipments.updateCustomerProfile>[0],
      ) => dispatch(shipments.updateCustomerProfile(arg)).unwrap(),
      quote: (arg: Parameters<typeof shipments.createShipmentQuote>[0]) =>
        dispatch(shipments.createShipmentQuote(arg)).unwrap(),
      checkout: (
        ...args: Parameters<typeof shipments.createShipmentCheckout>[0]
      ) => dispatch(shipments.createShipmentCheckout(args)).unwrap(),
      retry: (arg: Parameters<typeof shipments.retryShipmentPayment>[0]) =>
        dispatch(shipments.retryShipmentPayment(arg)).unwrap(),
      verify: (
        ...args: Parameters<typeof shipments.verifyShipmentPayment>[0]
      ) => dispatch(shipments.verifyShipmentPayment(args)).unwrap(),
      sync: (arg: Parameters<typeof shipments.syncShipmentPayment>[0]) =>
        dispatch(shipments.syncShipmentPayment(arg)).unwrap(),
    }),
    [dispatch],
  );
}

export function useFleetWorkflows() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      reportFailure: (
        ...args: Parameters<typeof fleet.reportDeliveryFailure>[0]
      ) => dispatch(fleet.reportDeliveryFailure(args)).unwrap(),
      failDelivery: (
        ...args: Parameters<typeof fleet.confirmDeliveryFailure>[0]
      ) => dispatch(fleet.confirmDeliveryFailure(args)).unwrap(),
      createVehicle: (arg: Parameters<typeof fleet.registerVehicle>[0]) =>
        dispatch(fleet.registerVehicle(arg)).unwrap(),
      fuel: (...args: Parameters<typeof fleet.updateVehicleFuel>[0]) =>
        dispatch(fleet.updateVehicleFuel(args)).unwrap(),
      inspect: (...args: Parameters<typeof fleet.inspectParcel>[0]) =>
        dispatch(fleet.inspectParcel(args)).unwrap(),
      plan: (...args: Parameters<typeof fleet.calculateFuelPlan>[0]) =>
        dispatch(fleet.calculateFuelPlan(args)).unwrap(),
      release: (arg: Parameters<typeof fleet.releaseShipment>[0]) =>
        dispatch(fleet.releaseShipment(arg)).unwrap(),
      reposition: (...args: Parameters<typeof fleet.repositionVehicle>[0]) =>
        dispatch(fleet.repositionVehicle(args)).unwrap(),
      assign: (...args: Parameters<typeof fleet.assignVehicle>[0]) =>
        dispatch(fleet.assignVehicle(args)).unwrap(),
      tripLocation: (
        arg: Parameters<typeof fleet.reportManualTripLocation>[0],
      ) => dispatch(fleet.reportManualTripLocation(arg)).unwrap(),
      manualLocation: (
        arg: Parameters<typeof fleet.setDriverAvailabilityLocation>[0],
      ) => dispatch(fleet.setDriverAvailabilityLocation(arg)).unwrap(),
      location: (...args: Parameters<typeof fleet.updateDriverGps>[0]) =>
        dispatch(fleet.updateDriverGps(args)).unwrap(),
      progress: (...args: Parameters<typeof fleet.updateShipmentProgress>[0]) =>
        dispatch(fleet.updateShipmentProgress(args)).unwrap(),
      acknowledge: (arg: Parameters<typeof fleet.acknowledgeDelivery>[0]) =>
        dispatch(fleet.acknowledgeDelivery(arg)).unwrap(),
      finalize: (...args: Parameters<typeof fleet.approveDelivery>[0]) =>
        dispatch(fleet.approveDelivery(args)).unwrap(),
      image: (arg: Parameters<typeof fleet.fetchInspectionImage>[0]) =>
        dispatch(fleet.fetchInspectionImage(arg)).unwrap(),
      tipCheckout: (
        ...args: Parameters<typeof fleet.createDriverTipCheckout>[0]
      ) => dispatch(fleet.createDriverTipCheckout(args)).unwrap(),
      tipVerify: (...args: Parameters<typeof fleet.verifyDriverTip>[0]) =>
        dispatch(fleet.verifyDriverTip(args)).unwrap(),
      tipSync: (arg: Parameters<typeof fleet.syncDriverTip>[0]) =>
        dispatch(fleet.syncDriverTip(arg)).unwrap(),
    }),
    [dispatch],
  );
}

export function useJourneyWorkflows() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      searchPlace: (
        query: string,
        signal?: AbortSignal,
        autocomplete = false,
      ) =>
        dispatch(searchLocations({ query, autocomplete }, { signal })).unwrap(),
      routeBetween: (
        pickup: IPlace,
        destination: IPlace,
        signal?: AbortSignal,
      ) =>
        dispatch(calculateRoute({ pickup, destination }, { signal })).unwrap(),
    }),
    [dispatch],
  );
}
