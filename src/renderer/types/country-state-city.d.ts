declare module "country-state-city" {
  export type CountryRecord = {
    isoCode: string;
    name: string;
  };

  export type StateRecord = {
    isoCode: string;
    name: string;
  };

  export type CityRecord = {
    name: string;
    latitude?: string;
    longitude?: string;
  };

  export const Country: {
    getAllCountries: () => CountryRecord[];
  };

  export const State: {
    getStatesOfCountry: (countryCode: string) => StateRecord[];
  };

  export const City: {
    getCitiesOfState: (countryCode: string, stateCode: string) => CityRecord[];
  };
}
