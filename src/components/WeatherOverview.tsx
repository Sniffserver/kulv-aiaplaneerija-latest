import React from 'react';
import { useGarden } from '../context/GardenContext';
import { Cloud, Droplets, RefreshCw } from 'lucide-react';

export const WeatherOverview: React.FC = () => {
  const { weather, isWeatherLoading, refreshWeather } = useGarden();

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="flex justify-between items-center mb-4">
        <div className="flex flex-col">
          <h3 className="text-lg font-semibold text-gray-800">{weather.locationName}</h3>
          {weather.lastUpdated && (
            <span className="text-xs text-gray-500">
              {weather.source === 'live' ? 'Reaalajas' : weather.source === 'cached' ? 'Vahemälust' : 'Võrguühenduseta'}{' '}
              · {weather.lastUpdated}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshWeather(true);
          }}
          disabled={isWeatherLoading}
          className="p-1 rounded hover:bg-gray-100"
          title="Värskenda"
        >
          <RefreshCw size={16} className={isWeatherLoading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="flex items-center gap-4">
        <div className="text-4xl font-bold">{Math.round(weather.temperature)}°C</div>
        <div className="flex flex-col">
          <div className="flex items-center gap-1 text-gray-600">
            <Cloud size={16} /> {weather.weatherDescription}
          </div>
          <div className="flex items-center gap-1 text-gray-600">
            <Droplets size={16} /> {weather.relativeHumidity ?? 65}% Õhuniiskus
          </div>
        </div>
      </div>
    </div>
  );
};
