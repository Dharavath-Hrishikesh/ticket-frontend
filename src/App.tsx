import { useEffect, useState } from 'react';
import SeatGrid from './components/SeatGrid';
import CheckoutModal from './components/CheckoutModal';

const API_BASE_URL = 'http://localhost:8080';

type BackendStatus = 'checking' | 'online' | 'offline';

/**
 * Pings the backend's /health endpoint to determine if it's reachable.
 * Returns 'online' only on a successful HTTP response (2xx); any
 * network failure or non-2xx response is treated as 'offline'.
 */
function useBackendStatus(): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>('checking');

  useEffect(() => {
    let isMounted = true;

    async function checkHealth() {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);

        if (!isMounted) return;

        setStatus(response.ok ? 'online' : 'offline');
      } catch (err) {
        console.error('Health check failed:', err);
        if (isMounted) {
          setStatus('offline');
        }
      }
    }

    checkHealth();

    return () => {
      isMounted = false;
    };
  }, []);

  return status;
}

function StatusBanner({ status }: { status: BackendStatus }) {
  if (status === 'checking') {
    return (
      <div className="w-full rounded-md bg-gray-100 px-4 py-3 text-sm font-medium text-gray-600">
        Checking backend status...
      </div>
    );
  }

  if (status === 'online') {
    return (
      <div className="w-full rounded-md bg-green-100 px-4 py-3 text-sm font-medium text-green-800">
        Backend Status: Online
      </div>
    );
  }

  return (
    <div className="w-full rounded-md bg-red-100 px-4 py-3 text-sm font-medium text-red-800">
      Backend Status: Offline
    </div>
  );
}

function App() {
  const backendStatus = useBackendStatus();

  // Generated once per app load to simulate a logged-in user.
  const [userId] = useState<string>(() => Math.random().toString(36).substring(7));

  // The seat currently being checked out, or null if no checkout is in progress.
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);

  function handleSeatLocked(seatId: string) {
    setSelectedSeat(seatId);
  }

  function handleCancel() {
    // We don't call an unlock endpoint here by design — the backend's
    // lock reaper will release this seat automatically after 5 minutes
    // if it's never booked.
    setSelectedSeat(null);
  }

  function handleSuccess() {
    setSelectedSeat(null);
  }

  return (
    <div className="mx-auto max-w-xl p-6">
      <h1 className="mb-4 text-xl font-semibold text-gray-900">
        Seat Reservation System
      </h1>
      <StatusBanner status={backendStatus} />

      <div className={`mt-6 transition-opacity ${selectedSeat ? 'opacity-30' : 'opacity-100'}`}>
        <SeatGrid userId={userId} onSeatLocked={handleSeatLocked} />
      </div>

      {selectedSeat && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40" />
          <CheckoutModal
            selectedSeat={selectedSeat}
            userId={userId}
            onCancel={handleCancel}
            onSuccess={handleSuccess}
          />
        </>
      )}
    </div>
  );
}

export default App;