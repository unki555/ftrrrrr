import { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, Upload, Heart, Volume2, VolumeX, List, User, Clock } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';

interface MusicProps {
  currentUser: any;
}

type Tab = 'all' | 'my' | 'liked';

export function Music({ currentUser }: MusicProps) {
  const [tracks, setTracks] = useState<any[]>([]);
  const [currentTrack, setCurrentTrack] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [trackTitle, setTrackTitle] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [bgColor, setBgColor] = useState('#1a1a2e');
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    loadTracks();
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      const audio = audioRef.current;
      
      const updateTime = () => setCurrentTime(audio.currentTime);
      const updateDuration = () => setDuration(audio.duration);
      const handleEnded = () => handleNext();

      audio.addEventListener('timeupdate', updateTime);
      audio.addEventListener('loadedmetadata', updateDuration);
      audio.addEventListener('ended', handleEnded);

      return () => {
        audio.removeEventListener('timeupdate', updateTime);
        audio.removeEventListener('loadedmetadata', updateDuration);
        audio.removeEventListener('ended', handleEnded);
      };
    }
  }, [currentTrack]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    const colors = ['#1a1a2e', '#16213e', '#0f3460', '#533483', '#2d4059', '#1f1f1f'];
    setBgColor(colors[Math.floor(Math.random() * colors.length)]);
  }, [currentTrack]);

  const loadTracks = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b8070d95/get-tracks`, {
        headers: { 'Authorization': `Bearer ${publicAnonKey}` }
      });
      const data = await response.json();
      setTracks(data.tracks || []);
      if (data.tracks && data.tracks.length > 0 && !currentTrack) {
        setCurrentTrack(data.tracks[0]);
      }
    } catch (err) {
      console.error('Failed to load tracks:', err);
    }
  };

  const handleUpload = async () => {
    if (!audioFile || !trackTitle) return;

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', audioFile);
      formData.append('username', currentUser.username);
      formData.append('type', 'track');

      const uploadRes = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b8070d95/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${publicAnonKey}` },
        body: formData
      });

      const uploadData = await uploadRes.json();

      if (uploadData.error) {
        alert(uploadData.error);
        setUploading(false);
        return;
      }

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b8070d95/upload-track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`
        },
        body: JSON.stringify({
          username: currentUser.username,
          title: trackTitle,
          artist: currentUser.username,
          audioUrl: uploadData.url
        })
      });

      const data = await response.json();
      if (data.track) {
        setTracks([data.track, ...tracks]);
        setShowUpload(false);
        setAudioFile(null);
        setTrackTitle('');
      }
    } catch (err) {
      console.error('Failed to upload track:', err);
      alert('Ошибка загрузки трека');
    } finally {
      setUploading(false);
    }
  };

  const handleLikeTrack = async (trackId: string) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b8070d95/like-track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`
        },
        body: JSON.stringify({
          trackId,
          username: currentUser.username
        })
      });

      const data = await response.json();
      if (data.track) {
        setTracks(tracks.map(t => t.id === trackId ? data.track : t));
        if (currentTrack?.id === trackId) {
          setCurrentTrack(data.track);
        }
      }
    } catch (err) {
      console.error('Failed to like track:', err);
    }
  };

  const handlePlayPause = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleNext = () => {
    const filteredTracks = getFilteredTracks();
    const currentIndex = filteredTracks.findIndex(t => t.id === currentTrack?.id);
    if (currentIndex < filteredTracks.length - 1) {
      setCurrentTrack(filteredTracks[currentIndex + 1]);
      setIsPlaying(false);
    }
  };

  const handlePrevious = () => {
    const filteredTracks = getFilteredTracks();
    const currentIndex = filteredTracks.findIndex(t => t.id === currentTrack?.id);
    if (currentIndex > 0) {
      setCurrentTrack(filteredTracks[currentIndex - 1]);
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getFilteredTracks = () => {
    switch (activeTab) {
      case 'my':
        return tracks.filter(track => track.uploader === currentUser.username);
      case 'liked':
        return tracks.filter(track => track.likes?.includes(currentUser?.username));
      default:
        return tracks;
    }
  };

  const filteredTracks = getFilteredTracks();

  return (
    <div 
      className="min-h-screen pb-32 md:pb-24 transition-colors duration-1000"
      style={{ background: `linear-gradient(180deg, ${bgColor} 0%, #000000 100%)` }}
    >
      <audio ref={audioRef} src={currentTrack?.audioUrl} />

      <div className="max-w-6xl mx-auto p-4 md:p-8">
        {/* Header with Upload */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-white text-2xl md:text-3xl font-bold">Музыка</h1>
          <button
            onClick={() => setShowUpload(!showUpload)}
            className="bg-white/10 backdrop-blur-md text-white px-4 py-2 rounded-full hover:bg-white/20 transition flex items-center gap-2 text-sm"
          >
            <Upload className="w-4 h-4" />
            Загрузить
          </button>
        </div>

        {/* Upload Form */}
        {showUpload && (
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 mb-6 border border-white/10">
            <h3 className="text-white text-lg font-bold mb-4">Загрузить трек</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-white/70 text-sm mb-2">Название трека</label>
                <input
                  type="text"
                  value={trackTitle}
                  onChange={(e) => setTrackTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/50 text-white placeholder-white/30 text-sm"
                  placeholder="Введите название"
                />
              </div>
              <div>
                <label className="block text-white/70 text-sm mb-2">Аудио файл (до 5MB)</label>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                  className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/50 text-white text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:bg-white/20 file:text-white hover:file:bg-white/30"
                />
              </div>
              <button
                onClick={handleUpload}
                disabled={!audioFile || !trackTitle || uploading}
                className="w-full bg-white text-black px-6 py-3 rounded-xl hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
              >
                {uploading ? 'Загрузка...' : 'Загрузить трек'}
              </button>
            </div>
          </div>
        )}

        {/* Current Track Player */}
        {currentTrack && (
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 md:p-8 mb-6 border border-white/10">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Album Art */}
              <div className="w-full md:w-48 h-48 bg-gradient-to-br from-white/20 to-white/5 rounded-2xl flex items-center justify-center flex-shrink-0">
                <div className="text-white/50">
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zm12-2c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z"/>
                  </svg>
                </div>
              </div>

              {/* Track Info & Controls */}
              <div className="flex-1">
                <h2 className="text-white text-xl md:text-2xl font-bold mb-1">{currentTrack.title}</h2>
                <p className="text-white/60 mb-6 text-sm">@{currentTrack.artist || currentTrack.uploader}</p>

                {/* Progress Bar */}
                <div className="mb-4">
                  <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer slider"
                    style={{
                      background: `linear-gradient(to right, #fff ${(currentTime / duration) * 100}%, rgba(255,255,255,0.2) ${(currentTime / duration) * 100}%)`
                    }}
                  />
                  <div className="flex justify-between text-white/50 text-xs mt-2">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handlePrevious}
                      className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition"
                    >
                      <SkipBack className="w-5 h-5" />
                    </button>

                    <button
                      onClick={handlePlayPause}
                      className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-black hover:bg-gray-100 transition shadow-lg"
                    >
                      {isPlaying ? (
                        <Pause className="w-6 h-6" />
                      ) : (
                        <Play className="w-6 h-6 ml-0.5" />
                      )}
                    </button>

                    <button
                      onClick={handleNext}
                      className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition"
                    >
                      <SkipForward className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Volume Control */}
                  <div className="hidden md:flex items-center gap-3">
                    <button
                      onClick={toggleMute}
                      className="text-white/70 hover:text-white transition"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      className="w-20 h-1 bg-white/20 rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-white text-black'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <List className="w-4 h-4 inline mr-2" />
            Все треки ({tracks.length})
          </button>
          <button
            onClick={() => setActiveTab('my')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition whitespace-nowrap ${
              activeTab === 'my'
                ? 'bg-white text-black'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <User className="w-4 h-4 inline mr-2" />
            Мои треки ({tracks.filter(t => t.uploader === currentUser.username).length})
          </button>
          <button
            onClick={() => setActiveTab('liked')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition whitespace-nowrap ${
              activeTab === 'liked'
                ? 'bg-white text-black'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Heart className="w-4 h-4 inline mr-2" />
            Понравившиеся ({tracks.filter(t => t.likes?.includes(currentUser?.username)).length})
          </button>
        </div>

        {/* Track List */}
        <div className="space-y-2">
          {filteredTracks.length === 0 ? (
            <div className="text-center text-white/50 py-12">
              <p className="mb-2">
                {activeTab === 'my' && 'У вас пока нет загруженных треков'}
                {activeTab === 'liked' && 'Вы еще не добавили треки в избранное'}
                {activeTab === 'all' && 'Пока нет треков'}
              </p>
              {activeTab === 'my' && (
                <button
                  onClick={() => setShowUpload(true)}
                  className="text-white hover:underline text-sm"
                >
                  Загрузить первый трек
                </button>
              )}
            </div>
          ) : (
            filteredTracks.map((track) => (
              <button
                key={track.id}
                onClick={() => {
                  setCurrentTrack(track);
                  setIsPlaying(false);
                }}
                className={`w-full p-4 rounded-xl transition text-left group ${
                  currentTrack?.id === track.id
                    ? 'bg-white/20 border border-white/30'
                    : 'bg-white/5 hover:bg-white/10 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    {currentTrack?.id === track.id && isPlaying ? (
                      <Pause className="w-5 h-5 text-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-white font-medium truncate text-sm">{track.title}</h4>
                    <p className="text-white/60 text-xs truncate">@{track.artist || track.uploader}</p>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-white/40 text-xs hidden md:flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {track.duration ? formatTime(track.duration) : '0:00'}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLikeTrack(track.id);
                      }}
                      className="p-2 hover:bg-white/10 rounded-full transition"
                    >
                      <Heart 
                        className={`w-5 h-5 transition ${
                          track.likes?.includes(currentUser?.username) 
                            ? 'fill-red-500 text-red-500' 
                            : 'text-white/40 hover:text-white'
                        }`} 
                      />
                    </button>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
