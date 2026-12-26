"use client";

import { createContext, useContext, useMemo, useState } from "react";

const BookingDateContext = createContext<{ date: string | null; setDate: (date: string) => void }>({ date: null, setDate: () => {} });

/** Lets the availability calendar hand the chosen day to the booking form on the same page. */
export function BookingDateProvider({ children }: { children: React.ReactNode }) {
  const [date, setDate] = useState<string | null>(null);
  const value = useMemo(() => ({ date, setDate }), [date]);
  return <BookingDateContext value={value}>{children}</BookingDateContext>;
}

export const useBookingDate = () => useContext(BookingDateContext);
