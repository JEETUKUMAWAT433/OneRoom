  import axios from 'axios'

  const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'https://oneroom-3.onrender.com/api' || '/api',
    // baseURL: import.meta.env.VITE_API_URL || '/api',

    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
    },
  })

  export default api
