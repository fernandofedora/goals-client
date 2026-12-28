import { useCallback, useEffect, useState } from 'react';
import api from '../api';
import { normalizeLayout } from '../components/dashboard/layout';
import { getPrefJSON, removePref, setPrefJSON } from '../utils/userStorage';

const PREF_KEY = 'dashboard_layout';

/**
 * The Dashboard's card layout (#126). Starts from this browser's copy so the
 * page draws without a jump, then takes the server's, which follows the user
 * to other devices. `save(layout | null)` resolves once the server has it
 * (null goes back to the default) and rejects if it couldn't be saved, so the
 * caller can keep its dialog open.
 */
export default function useDashboardLayout() {
  const [layout, setLayout] = useState(() =>
    normalizeLayout(getPrefJSON(PREF_KEY)),
  );

  const apply = useCallback((saved) => {
    if (saved) setPrefJSON(PREF_KEY, saved);
    else removePref(PREF_KEY);
    setLayout(normalizeLayout(saved));
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .get('/user/me')
      .then((res) => {
        // An older server doesn't send the field: keep the local copy.
        if (alive && res.data && 'dashboardLayout' in res.data)
          apply(res.data.dashboardLayout);
      })
      .catch(() => {
        /* offline or failing: the local copy stays */
      });
    return () => {
      alive = false;
    };
  }, [apply]);

  const save = useCallback(
    async (next) => {
      const res = await api.put('/user/me/dashboard-layout', { layout: next });
      apply(res.data?.dashboardLayout ?? null);
    },
    [apply],
  );

  return { layout, save };
}
