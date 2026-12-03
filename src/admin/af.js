import { useNavigate } from 'react-router-dom';
import { api } from '../lib.jsx';

// api() for owner pages: on 401 (logged out) go back to the login screen.
export function useAdminFetch() {
  const nav = useNavigate();
  return async (path, opts) => {
    try {
      return await api(path, opts);
    } catch (e) {
      if (e.status === 401) {
        nav('/admin');
        window.location.reload();
      }
      throw e;
    }
  };
}
