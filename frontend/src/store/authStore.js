import { create } from 'zustand'
import { authAPI } from '../services/api'
const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  token: localStorage.getItem('token') || null,
  loading: false,
  login: async (email, motDePasse) => {
    set({ loading: true })
    try {
      const { data } = await authAPI.login({ email, motDePasse })
      const { token, utilisateur } = data.data
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(utilisateur))
      set({ user: utilisateur, token, loading: false })
      return { success: true }
    } catch (err) {
      set({ loading: false })
      return { success: false, message: err.response?.data?.message || 'Erreur de connexion' }
    }
  },
  logout: () => { localStorage.clear(); set({ user: null, token: null }) },
  isChefService: () => get().user?.role === 'CHEF_SERVICE',
  isChefBureau: () => ['CHEF_SERVICE','CHEF_BUREAU'].includes(get().user?.role),
  canTerrain: () => ['CHEF_SERVICE','CHEF_BUREAU','CHEF_BRIGADE','AGENT'].includes(get().user?.role),
}))
export default useAuthStore
