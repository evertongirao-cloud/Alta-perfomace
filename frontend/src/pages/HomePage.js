import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Wrench, Search, CheckCircle, AlertCircle, Clock } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HomePage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    nome_solicitante: '',
    localidade: '',
    tipo_problema: '',
    descricao: '',
    urgencia: ''
  });
  const [foto, setFoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [numeroBusca, setNumeroBusca] = useState('');
  const [chamadoEncontrado, setChamadoEncontrado] = useState(null);
  const [avaliacao, setAvaliacao] = useState({ estrelas: 0, comentario: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Criar chamado
      const response = await axios.post(`${API}/chamados`, formData);
      const chamado = response.data;

      // Upload foto se existir
      if (foto) {
        const formDataFile = new FormData();
        formDataFile.append('file', foto);
        await axios.post(`${API}/chamados/${chamado.id}/upload-foto`, formDataFile);
      }

      toast.success(`Chamado #${chamado.numero_chamado} criado com sucesso!`);
      
      // Limpar formulário
      setFormData({
        nome_solicitante: '',
        localidade: '',
        tipo_problema: '',
        descricao: '',
        urgencia: ''
      });
      setFoto(null);
    } catch (error) {
      toast.error('Erro ao criar chamado. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const buscarChamado = async () => {
    if (!numeroBusca) {
      toast.error('Digite o número do chamado');
      return;
    }

    try {
      const response = await axios.get(`${API}/chamados/numero/${numeroBusca}`);
      setChamadoEncontrado(response.data);
      
      // Verificar se já tem avaliação
      const avaliacoes = await axios.get(`${API}/avaliacoes`);
      const temAvaliacao = avaliacoes.data.some(a => a.chamado_id === response.data.id);
      if (temAvaliacao) {
        setChamadoEncontrado({...response.data, jaAvaliado: true});
      }
    } catch (error) {
      toast.error('Chamado não encontrado');
      setChamadoEncontrado(null);
    }
  };

  const enviarAvaliacao = async () => {
    if (avaliacao.estrelas === 0) {
      toast.error('Selecione uma avaliação');
      return;
    }

    try {
      await axios.post(`${API}/chamados/${chamadoEncontrado.id}/avaliacao`, avaliacao);
      toast.success('Avaliação enviada com sucesso!');
      setChamadoEncontrado({...chamadoEncontrado, jaAvaliado: true});
      setAvaliacao({ estrelas: 0, comentario: '' });
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao enviar avaliação');
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'Aberto': return <AlertCircle className="w-5 h-5 text-yellow-400" />;
      case 'Em Execução': return <Clock className="w-5 h-5 text-blue-400" />;
      case 'Finalizado': return <CheckCircle className="w-5 h-5 text-green-400" />;
      default: return null;
    }
  };

  const getUrgenciaColor = (urgencia) => {
    switch(urgencia) {
      case 'Baixa': return 'bg-green-500';
      case 'Média': return 'bg-yellow-500';
      case 'Alta': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800">
      {/* Header */}
      <header className="bg-blue-950/50 backdrop-blur-sm border-b border-blue-800/50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-400 rounded-lg flex items-center justify-center">
              <Wrench className="w-6 h-6 text-blue-950" />
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-white">Sistema de Manutenção</h1>
          </div>
          <Button 
            onClick={() => navigate('/login')} 
            variant="outline"
            className="bg-transparent border-yellow-400 text-yellow-400 hover:bg-yellow-400 hover:text-blue-950"
            data-testid="btn-login"
          >
            Painel Admin
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <Tabs defaultValue="abrir" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-blue-900/50 mb-8">
            <TabsTrigger 
              value="abrir" 
              className="data-[state=active]:bg-yellow-400 data-[state=active]:text-blue-950"
              data-testid="tab-abrir-chamado"
            >
              Abrir Chamado
            </TabsTrigger>
            <TabsTrigger 
              value="acompanhar" 
              className="data-[state=active]:bg-yellow-400 data-[state=active]:text-blue-950"
              data-testid="tab-acompanhar-chamado"
            >
              Acompanhar Chamado
            </TabsTrigger>
          </TabsList>

          {/* Abrir Chamado */}
          <TabsContent value="abrir">
            <Card className="bg-white/95 backdrop-blur border-blue-800/20">
              <CardHeader>
                <CardTitle className="text-2xl text-blue-950">Abrir Novo Chamado</CardTitle>
                <CardDescription>Preencha os dados abaixo para registrar sua solicitação</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nome" className="text-blue-950">Nome Completo *</Label>
                      <Input
                        id="nome"
                        data-testid="input-nome-solicitante"
                        value={formData.nome_solicitante}
                        onChange={(e) => setFormData({...formData, nome_solicitante: e.target.value})}
                        required
                        className="border-blue-200 focus:border-yellow-400"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="localidade" className="text-blue-950">Localidade *</Label>
                      <Input
                        id="localidade"
                        data-testid="input-localidade"
                        value={formData.localidade}
                        onChange={(e) => setFormData({...formData, localidade: e.target.value})}
                        required
                        className="border-blue-200 focus:border-yellow-400"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="tipo" className="text-blue-950">Tipo de Problema *</Label>
                      <Select 
                        value={formData.tipo_problema} 
                        onValueChange={(value) => setFormData({...formData, tipo_problema: value})}
                        required
                      >
                        <SelectTrigger data-testid="select-tipo-problema" className="border-blue-200">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Elétrica">Elétrica</SelectItem>
                          <SelectItem value="Hidráulica">Hidráulica</SelectItem>
                          <SelectItem value="Informática">Informática</SelectItem>
                          <SelectItem value="Limpeza">Limpeza</SelectItem>
                          <SelectItem value="Estrutura">Estrutura</SelectItem>
                          <SelectItem value="Outros">Outros</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="urgencia" className="text-blue-950">Urgência *</Label>
                      <Select 
                        value={formData.urgencia} 
                        onValueChange={(value) => setFormData({...formData, urgencia: value})}
                        required
                      >
                        <SelectTrigger data-testid="select-urgencia" className="border-blue-200">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Baixa">Baixa</SelectItem>
                          <SelectItem value="Média">Média</SelectItem>
                          <SelectItem value="Alta">Alta</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="descricao" className="text-blue-950">Descrição do Problema *</Label>
                    <Textarea
                      id="descricao"
                      data-testid="textarea-descricao"
                      value={formData.descricao}
                      onChange={(e) => setFormData({...formData, descricao: e.target.value})}
                      required
                      rows={4}
                      className="border-blue-200 focus:border-yellow-400"
                      placeholder="Descreva detalhadamente o problema..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="foto" className="text-blue-950">Foto do Problema (opcional)</Label>
                    <Input
                      id="foto"
                      data-testid="input-foto"
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={(e) => setFoto(e.target.files[0])}
                      className="border-blue-200"
                    />
                    <p className="text-xs text-gray-500">Formatos aceitos: JPG, PNG (máx. 5MB)</p>
                  </div>

                  <Button 
                    type="submit" 
                    disabled={loading}
                    data-testid="btn-enviar-chamado"
                    className="w-full bg-yellow-400 hover:bg-yellow-500 text-blue-950 font-semibold py-6 text-lg"
                  >
                    {loading ? 'Enviando...' : 'Enviar Chamado'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Acompanhar Chamado */}
          <TabsContent value="acompanhar">
            <Card className="bg-white/95 backdrop-blur border-blue-800/20">
              <CardHeader>
                <CardTitle className="text-2xl text-blue-950">Acompanhar Chamado</CardTitle>
                <CardDescription>Digite o número do chamado para acompanhar o status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex gap-2">
                  <Input
                    data-testid="input-numero-busca"
                    placeholder="Ex: 00001"
                    value={numeroBusca}
                    onChange={(e) => setNumeroBusca(e.target.value)}
                    className="border-blue-200"
                  />
                  <Button 
                    onClick={buscarChamado}
                    data-testid="btn-buscar-chamado"
                    className="bg-yellow-400 hover:bg-yellow-500 text-blue-950"
                  >
                    <Search className="w-4 h-4 mr-2" />
                    Buscar
                  </Button>
                </div>

                {chamadoEncontrado && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xl font-semibold text-blue-950">Chamado #{chamadoEncontrado.numero_chamado}</h3>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(chamadoEncontrado.status)}
                          <span className="font-medium text-blue-950">{chamadoEncontrado.status}</span>
                        </div>
                      </div>
                      
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Solicitante</p>
                          <p className="font-medium text-blue-950">{chamadoEncontrado.nome_solicitante}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Localidade</p>
                          <p className="font-medium text-blue-950">{chamadoEncontrado.localidade}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Tipo</p>
                          <p className="font-medium text-blue-950">{chamadoEncontrado.tipo_problema}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Urgência</p>
                          <span className={`inline-block px-2 py-1 rounded text-white text-xs ${getUrgenciaColor(chamadoEncontrado.urgencia)}`}>
                            {chamadoEncontrado.urgencia}
                          </span>
                        </div>
                        <div>
                          <p className="text-gray-600">Data Abertura</p>
                          <p className="font-medium text-blue-950">{new Date(chamadoEncontrado.data_abertura).toLocaleString('pt-BR')}</p>
                        </div>
                        {chamadoEncontrado.responsavel_nome && (
                          <div>
                            <p className="text-gray-600">Responsável</p>
                            <p className="font-medium text-blue-950">{chamadoEncontrado.responsavel_nome}</p>
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-gray-600 mb-1">Descrição</p>
                        <p className="text-blue-950">{chamadoEncontrado.descricao}</p>
                      </div>

                      {chamadoEncontrado.observacoes && (
                        <div>
                          <p className="text-gray-600 mb-1">Observações</p>
                          <p className="text-blue-950">{chamadoEncontrado.observacoes}</p>
                        </div>
                      )}
                    </div>

                    {/* Avaliação */}
                    {chamadoEncontrado.status === 'Finalizado' && !chamadoEncontrado.jaAvaliado && (
                      <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200">
                        <CardHeader>
                          <CardTitle className="text-lg text-blue-950">Avalie o Serviço</CardTitle>
                          <CardDescription>Como foi o atendimento?</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="flex justify-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                data-testid={`star-${star}`}
                                onClick={() => setAvaliacao({...avaliacao, estrelas: star})}
                                className="text-3xl transition-all hover:scale-110"
                              >
                                {star <= avaliacao.estrelas ? '⭐' : '☆'}
                              </button>
                            ))}
                          </div>
                          <Textarea
                            data-testid="textarea-comentario-avaliacao"
                            placeholder="Comentário (opcional)"
                            value={avaliacao.comentario}
                            onChange={(e) => setAvaliacao({...avaliacao, comentario: e.target.value})}
                            rows={3}
                          />
                          <Button 
                            onClick={enviarAvaliacao}
                            data-testid="btn-enviar-avaliacao"
                            className="w-full bg-yellow-400 hover:bg-yellow-500 text-blue-950"
                          >
                            Enviar Avaliação
                          </Button>
                        </CardContent>
                      </Card>
                    )}

                    {chamadoEncontrado.jaAvaliado && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                        <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                        <p className="text-green-700 font-medium">Chamado já foi avaliado</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="bg-blue-950/50 backdrop-blur-sm border-t border-blue-800/50 py-4 mt-12">
        <div className="container mx-auto px-4 text-center text-white/70 text-sm">
          Criado por Everton Carlos
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
