"use client";

import React, { useEffect, useState } from "react";
import { Calendar, MapPin } from "lucide-react";
import { StorefrontHeader } from "@/components/StorefrontHeader";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { AccountSidebar } from "@/components/AccountSidebar";
import { BespokeModal } from "@/components/BespokeModal";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface Appointment {
  id: string;
  preferredDate: string;
  atelierCity: string;
  notes: string | null;
  status: string;
}

export default function AccountAppointmentsPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const load = () => {
    if (!user) return;
    apiFetch<{ appointments: Appointment[] }>("/appointments")
      .then((res) => setAppointments(res.appointments))
      .catch(() => {});
  };

  useEffect(load, [user]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0]">
      <StorefrontHeader onOpenBespoke={() => setModalOpen(true)} />
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-3">
            <AccountSidebar />
          </div>
          <div className="lg:col-span-9 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-serif text-2xl sm:text-3xl font-medium">Bespoke Appointments</h1>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="devi-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                + Book Private Consultation
              </button>
            </div>
            <div className="space-y-3">
              {appointments.map((a) => (
                <div key={a.id} className="devi-card p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-sm inline-flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#8B6D38]" /> {a.atelierCity}
                    </p>
                    <p className="text-xs text-[#5B5044] inline-flex items-center gap-2 sm:ml-6">
                      <Calendar className="w-3.5 h-3.5 shrink-0" /> {a.preferredDate}
                    </p>
                    {a.notes && <p className="text-xs text-[#6E6356] sm:ml-6">{a.notes}</p>}
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#E6F3EA] text-[#216B42] text-xs font-semibold">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      <StorefrontFooter />
      <BespokeModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          load();
        }}
      />
    </div>
  );
}
