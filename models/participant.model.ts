export interface Participant { id: string; name: string; registrations: Registration[]; }
export interface Registration { id: string; game: Game; modality: 'individual' | 'grupo'; status: string; paymentStatus: string; eligible: boolean; team?: Team; }
export interface Game { id: string; name: string; genre: string | null; modality: string; maxParticipants: number | null; }
export interface Team { id: string; name: string; }
