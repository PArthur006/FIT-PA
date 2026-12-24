export const environment = {
  production: false,
  // Usa o host atual. Se no celular você acessar http://192.168.1.205:4200, a API será http://192.168.1.205:5142/api
  apiUrl:
    typeof window !== 'undefined'
      ? `http://${window.location.hostname}:5142/api`
      : 'http://localhost:5142/api',
  sentryDsn: '',
};
