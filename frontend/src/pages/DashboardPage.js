import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { 
  Wrench, 
  LogOut, 
  LayoutDashboard, 
  FileText, 
  Users, 
  Settings, 
  Star,
  Trash2,
  Edit
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DashboardPage = ({ setIsAuthenticated }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    loadStats();
  }, [location.pathname]);

  const loadStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Erro ao carregar estat\u00edsticas');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsAuthenticated(false);
    navigate('/');
    toast.success('Logout realizado');
  };

  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Painel' },
    { path: '/dashboard/chamados', icon: FileText, label: 'Chamados' },
    { path: '/dashboard/responsaveis', icon: Users, label: 'Respons\u00e1veis' },
    { path: '/dashboard/avaliacoes', icon: Star, label: 'Avalia\u00e7\u00f5es' },
    { path: '/dashboard/config', icon: Settings, label: 'Configura\u00e7\u00f5es' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-blue-950/90 backdrop-blur border-r border-blue-800/50 z-50">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-yellow-400 rounded-lg flex items-center justify-center">
              <Wrench className="w-6 h-6 text-blue-950" />
            </div>
            <h1 className="text-lg font-bold text-white">Admin</h1>
          </div>

          <nav className="space-y-2">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  data-testid={`menu-${item.label.toLowerCase()}`}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg font-medium ${
                    isActive
                      ? 'bg-yellow-400 text-blue-950'
                      : 'text-white hover:bg-blue-900/50'
                  }`}
                  style={{transition: 'background-color 0.2s ease'}}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {stats && (
            <div className="mt-8 p-4 bg-blue-900/50 rounded-lg text-white text-sm space-y-2">
              <p className="font-semibold">Estat\u00edsticas R\u00e1pidas</p>
              <div className="space-y-1">
                <p>Total: <strong>{stats.total}</strong></p>
                <p>Abertos: <strong>{stats.abertos}</strong></p>
                <p>Em Execu\u00e7\u00e3o: <strong>{stats.em_execucao}</strong></p>
                <p>Finalizados: <strong>{stats.finalizados}</strong></p>
              </div>
            </div>
          )}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-6">
          <Button
            onClick={handleLogout}
            data-testid="btn-logout"
            variant="outline"
            className="w-full border-yellow-400 text-yellow-400 hover:bg-yellow-400 hover:text-blue-950"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8">
        <Routes>
          <Route path="/" element={<Overview stats={stats} />} />
          <Route path="/chamados" element={<Chamados />} />
          <Route path="/responsaveis" element={<Responsaveis />} />
          <Route path="/avaliacoes" element={<Avaliacoes />} />
          <Route path="/config" element={<Configuracoes />} />
        </Routes>
      </main>
    </div>
  );
};

// Overview Component
const Overview = ({ stats }) => {
  const [chamados, setChamados] = useState({ abertos: [], emExecucao: [], finalizados: [] });

  useEffect(() => {
    loadChamados();
  }, []);

  const loadChamados = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [abertosRes, emExecucaoRes, finalizadosRes] = await Promise.all([
        axios.get(`${API}/chamados?status=Aberto`, config),
        axios.get(`${API}/chamados?status=Em Execu\u00e7\u00e3o`, config),
        axios.get(`${API}/chamados?status=Finalizado`, config)
      ]);

      setChamados({
        abertos: abertosRes.data,
        emExecucao: emExecucaoRes.data,
        finalizados: finalizadosRes.data
      });
    } catch (error) {
      toast.error('Erro ao carregar chamados');
    }
  };

  const ChamadoCard = ({ chamado }) => {
    const getUrgenciaColor = (urgencia) => {
      switch(urgencia) {
        case 'Baixa': return 'bg-green-500';
        case 'M\u00e9dia': return 'bg-yellow-500';
        case 'Alta': return 'bg-red-500';
        default: return 'bg-gray-500';
      }
    };

    return (
      <Card className="chamado-card bg-white/95 mb-3" data-testid={`chamado-card-${chamado.numero_chamado}`}>
        <CardContent className="p-4">
          <div className="flex justify-between items-start mb-2">
            <h4 className="font-semibold text-blue-950">#{chamado.numero_chamado}</h4>
            <span className={`px-2 py-1 rounded text-white text-xs ${getUrgenciaColor(chamado.urgencia)}`}>
              {chamado.urgencia}
            </span>
          </div>
          <p className="text-sm text-gray-700 mb-1"><strong>{chamado.tipo_problema}</strong></p>
          <p className="text-xs text-gray-600 mb-2">{chamado.localidade}</p>
          <p className="text-xs text-gray-500 line-clamp-2">{chamado.descricao}</p>
          {chamado.responsavel_nome && (
            <p className="text-xs text-blue-600 mt-2">Respons\u00e1vel: {chamado.responsavel_nome}</p>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-white">Painel de Controle</h2>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-white/95">
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">Total</p>
              <p className="text-3xl font-bold text-blue-950">{stats.total}</p>
            </CardContent>
          </Card>
          <Card className="bg-white/95">
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">Abertos</p>
              <p className="text-3xl font-bold text-yellow-500">{stats.abertos}</p>
            </CardContent>
          </Card>
          <Card className="bg-white/95">
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">Em Execu\u00e7\u00e3o</p>
              <p className="text-3xl font-bold text-blue-500">{stats.em_execucao}</p>
            </CardContent>
          </Card>
          <Card className="bg-white/95">
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">Finalizados</p>
              <p className="text-3xl font-bold text-green-500">{stats.finalizados}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <h3 className="text-xl font-semibold text-white mb-4">Abertos</h3>
          <div className="kanban-column space-y-2">
            {chamados.abertos.map(c => <ChamadoCard key={c.id} chamado={c} />)}
          </div>
        </div>
        <div>
          <h3 className="text-xl font-semibold text-white mb-4">Em Execu\u00e7\u00e3o</h3>
          <div className="kanban-column space-y-2">
            {chamados.emExecucao.map(c => <ChamadoCard key={c.id} chamado={c} />)}
          </div>
        </div>
        <div>
          <h3 className="text-xl font-semibold text-white mb-4">Finalizados</h3>
          <div className="kanban-column space-y-2">
            {chamados.finalizados.map(c => <ChamadoCard key={c.id} chamado={c} />)}
          </div>
        </div>
      </div>
    </div>
  );
};

// Chamados Component
const Chamados = () => {
  const [chamados, setChamados] = useState([]);
  const [responsaveis, setResponsaveis] = useState([]);
  const [editingChamado, setEditingChamado] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, chamado: null });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [chamadosRes, responsaveisRes] = await Promise.all([
        axios.get(`${API}/chamados`, config),
        axios.get(`${API}/responsaveis`, config)
      ]);

      setChamados(chamadosRes.data);
      setResponsaveis(responsaveisRes.data);
    } catch (error) {
      toast.error('Erro ao carregar dados');
    }
  };

  const handleUpdate = async (chamadoId, data) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API}/chamados/${chamadoId}`, data, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Chamado atualizado');
      setEditingChamado(null);
      loadData();
    } catch (error) {
      toast.error('Erro ao atualizar chamado');
    }
  };

  const handleDelete = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API}/chamados/${deleteDialog.chamado.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Chamado exclu\u00eddo');
      setDeleteDialog({ open: false, chamado: null });
      loadData();
    } catch (error) {
      toast.error('Erro ao excluir chamado');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-white">Todos os Chamados</h2>

      <div className="space-y-3">
        {chamados.map((chamado) => (
          <Card key={chamado.id} className="bg-white/95" data-testid={`chamado-item-${chamado.numero_chamado}`}>
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-xl font-semibold text-blue-950">#{chamado.numero_chamado}</h3>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      chamado.status === 'Aberto' ? 'bg-yellow-100 text-yellow-700' :
                      chamado.status === 'Em Execu\u00e7\u00e3o' ? 'bg-blue-100 text-blue-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {chamado.status}
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-2 text-sm mb-3">
                    <p><strong>Solicitante:</strong> {chamado.nome_solicitante}</p>
                    <p><strong>Localidade:</strong> {chamado.localidade}</p>
                    <p><strong>Tipo:</strong> {chamado.tipo_problema}</p>
                    <p><strong>Urg\u00eancia:</strong> {chamado.urgencia}</p>
                    {chamado.responsavel_nome && (
                      <p><strong>Respons\u00e1vel:</strong> {chamado.responsavel_nome}</p>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{chamado.descricao}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingChamado(chamado)}
                    data-testid={`btn-edit-${chamado.numero_chamado}`}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteDialog({ open: true, chamado })}
                    data-testid={`btn-delete-${chamado.numero_chamado}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingChamado} onOpenChange={() => setEditingChamado(null)}>
        <DialogContent className="bg-white max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Chamado #{editingChamado?.numero_chamado}</DialogTitle>
          </DialogHeader>
          {editingChamado && (
            <EditChamadoForm
              chamado={editingChamado}
              responsaveis={responsaveis}
              onSubmit={(data) => handleUpdate(editingChamado.id, data)}
              onCancel={() => setEditingChamado(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => setDeleteDialog({ open, chamado: null })}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir chamado?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta a\u00e7\u00e3o n\u00e3o pode ser desfeita. O chamado #{deleteDialog.chamado?.numero_chamado} ser\u00e1 exclu\u00eddo permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const EditChamadoForm = ({ chamado, responsaveis, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    status: chamado.status,
    responsavel_id: chamado.responsavel_id || '',
    observacoes: chamado.observacoes || ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Status</Label>
        <Select value={formData.status} onValueChange={(value) => setFormData({...formData, status: value})}>
          <SelectTrigger data-testid="select-status-edit">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Aberto">Aberto</SelectItem>
            <SelectItem value="Em Execu\u00e7\u00e3o">Em Execu\u00e7\u00e3o</SelectItem>
            <SelectItem value="Finalizado">Finalizado</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Respons\u00e1vel</Label>
        <Select value={formData.responsavel_id} onValueChange={(value) => setFormData({...formData, responsavel_id: value})}>
          <SelectTrigger data-testid="select-responsavel-edit">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {responsaveis.map(r => (
              <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Observa\u00e7\u00f5es</Label>
        <Textarea
          data-testid="textarea-observacoes-edit"
          value={formData.observacoes}
          onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
          rows={3}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" data-testid="btn-save-edit" className="bg-yellow-400 hover:bg-yellow-500 text-blue-950">Salvar</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
};

// Responsaveis Component
const Responsaveis = () => {
  const [responsaveis, setResponsaveis] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingResp, setEditingResp] = useState(null);
  const [formData, setFormData] = useState({ nome: '', email: '', telefone: '' });

  useEffect(() => {
    loadResponsaveis();
  }, []);

  const loadResponsaveis = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/responsaveis`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResponsaveis(response.data);
    } catch (error) {
      toast.error('Erro ao carregar respons\u00e1veis');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      if (editingResp) {
        await axios.put(`${API}/responsaveis/${editingResp.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Respons\u00e1vel atualizado');
      } else {
        await axios.post(`${API}/responsaveis`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Respons\u00e1vel criado');
      }
      setFormData({ nome: '', email: '', telefone: '' });
      setShowForm(false);
      setEditingResp(null);
      loadResponsaveis();
    } catch (error) {
      toast.error('Erro ao salvar respons\u00e1vel');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deseja excluir este respons\u00e1vel?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API}/responsaveis/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Respons\u00e1vel exclu\u00eddo');
      loadResponsaveis();
    } catch (error) {
      toast.error('Erro ao excluir respons\u00e1vel');
    }
  };

  const handleEdit = (resp) => {
    setEditingResp(resp);
    setFormData({ nome: resp.nome, email: resp.email || '', telefone: resp.telefone || '' });
    setShowForm(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold text-white">Respons\u00e1veis</h2>
        <Button
          onClick={() => {
            setShowForm(!showForm);
            setEditingResp(null);
            setFormData({ nome: '', email: '', telefone: '' });
          }}
          data-testid="btn-add-responsavel"
          className="bg-yellow-400 hover:bg-yellow-500 text-blue-950"
        >
          {showForm ? 'Cancelar' : 'Adicionar Respons\u00e1vel'}
        </Button>
      </div>

      {showForm && (
        <Card className="bg-white/95">
          <CardHeader>
            <CardTitle>{editingResp ? 'Editar' : 'Novo'} Respons\u00e1vel</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input
                  data-testid="input-nome-responsavel"
                  value={formData.nome}
                  onChange={(e) => setFormData({...formData, nome: e.target.value})}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>E-mail</Label>
                <Input
                  data-testid="input-email-responsavel"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input
                  data-testid="input-telefone-responsavel"
                  value={formData.telefone}
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                />
              </div>
              <Button type="submit" data-testid="btn-save-responsavel" className="bg-yellow-400 hover:bg-yellow-500 text-blue-950">
                Salvar
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {responsaveis.map((resp) => (
          <Card key={resp.id} className="bg-white/95" data-testid={`responsavel-card-${resp.id}`}>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-blue-950 mb-2">{resp.nome}</h3>
              {resp.email && <p className="text-sm text-gray-600 mb-1">{resp.email}</p>}
              {resp.telefone && <p className="text-sm text-gray-600 mb-3">{resp.telefone}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleEdit(resp)}
                  data-testid={`btn-edit-responsavel-${resp.id}`}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDelete(resp.id)}
                  data-testid={`btn-delete-responsavel-${resp.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

// Avaliacoes Component
const Avaliacoes = () => {
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [chamados, setChamados] = useState({});

  useEffect(() => {
    loadAvaliacoes();
  }, []);

  const loadAvaliacoes = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [avaliacoesRes, chamadosRes] = await Promise.all([
        axios.get(`${API}/avaliacoes`, config),
        axios.get(`${API}/chamados`, config)
      ]);

      setAvaliacoes(avaliacoesRes.data);
      
      const chamadosMap = {};
      chamadosRes.data.forEach(c => {
        chamadosMap[c.id] = c;
      });
      setChamados(chamadosMap);
    } catch (error) {
      toast.error('Erro ao carregar avalia\u00e7\u00f5es');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-white">Avalia\u00e7\u00f5es</h2>

      <div className="space-y-4">
        {avaliacoes.map((aval) => {
          const chamado = chamados[aval.chamado_id];
          return (
            <Card key={aval.id} className="bg-white/95" data-testid={`avaliacao-card-${aval.id}`}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-blue-950 mb-2">
                      Chamado #{chamado?.numero_chamado}
                    </h3>
                    <div className="flex items-center gap-2 mb-2">
                      {[...Array(5)].map((_, i) => (
                        <span key={i} className="text-2xl">
                          {i < aval.estrelas ? '\u2b50' : '\u2606'}
                        </span>
                      ))}
                      <span className="text-sm text-gray-600">({aval.estrelas}/5)</span>
                    </div>
                    {aval.comentario && (
                      <p className="text-sm text-gray-700 mb-2">{aval.comentario}</p>
                    )}
                    <p className="text-xs text-gray-500">
                      Avaliado em: {new Date(aval.data_avaliacao).toLocaleString('pt-BR')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {avaliacoes.length === 0 && (
          <Card className="bg-white/95">
            <CardContent className="p-6 text-center text-gray-500">
              Nenhuma avalia\u00e7\u00e3o ainda
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

// Configuracoes Component
const Configuracoes = () => {
  const [config, setConfig] = useState({
    smtp_host: '',
    smtp_port: 587,
    smtp_user: '',
    smtp_password: '',
    email_notificacao: ''
  });

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/configuracoes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConfig(response.data);
    } catch (error) {
      toast.error('Erro ao carregar configura\u00e7\u00f5es');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API}/configuracoes`, config, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Configura\u00e7\u00f5es salvas');
    } catch (error) {
      toast.error('Erro ao salvar configura\u00e7\u00f5es');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-white">Configura\u00e7\u00f5es</h2>

      <Card className="bg-white/95">
        <CardHeader>
          <CardTitle>Configura\u00e7\u00f5es de E-mail (SMTP)</CardTitle>
          <CardDescription>Configure o servidor SMTP para envio de notifica\u00e7\u00f5es</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Servidor SMTP</Label>
                <Input
                  data-testid="input-smtp-host"
                  placeholder="smtp.gmail.com"
                  value={config.smtp_host}
                  onChange={(e) => setConfig({...config, smtp_host: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label>Porta SMTP</Label>
                <Input
                  data-testid="input-smtp-port"
                  type="number"
                  placeholder="587"
                  value={config.smtp_port}
                  onChange={(e) => setConfig({...config, smtp_port: parseInt(e.target.value)})}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Usu\u00e1rio SMTP (E-mail)</Label>
              <Input
                data-testid="input-smtp-user"
                type="email"
                placeholder="seu-email@gmail.com"
                value={config.smtp_user}
                onChange={(e) => setConfig({...config, smtp_user: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>Senha SMTP</Label>
              <Input
                data-testid="input-smtp-password"
                type="password"
                placeholder="Senha ou senha de app"
                value={config.smtp_password}
                onChange={(e) => setConfig({...config, smtp_password: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>E-mail para Receber Notifica\u00e7\u00f5es</Label>
              <Input
                data-testid="input-email-notificacao"
                type="email"
                placeholder="manutencao@empresa.com"
                value={config.email_notificacao}
                onChange={(e) => setConfig({...config, email_notificacao: e.target.value})}
              />
            </div>
            <Button type="submit" data-testid="btn-save-config" className="bg-yellow-400 hover:bg-yellow-500 text-blue-950">
              Salvar Configura\u00e7\u00f5es
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardPage;
