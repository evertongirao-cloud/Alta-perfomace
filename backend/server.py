from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorGridFSBucket
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timezone, timedelta
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from bson import ObjectId
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('SECRET_KEY', 'sua-chave-secreta-super-segura-123')
ALGORITHM = "HS256"

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
fs = AsyncIOMotorGridFSBucket(db)

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class Usuario(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str
    role: str = "admin"

class UsuarioLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class Responsavel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    email: Optional[str] = None
    telefone: Optional[str] = None

class ResponsavelCreate(BaseModel):
    nome: str
    email: Optional[str] = None
    telefone: Optional[str] = None

class Configuracao(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "config_principal"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    email_notificacao: str = ""

class ConfiguracaoUpdate(BaseModel):
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = None
    smtp_user: Optional[str] = None
    smtp_password: Optional[str] = None
    email_notificacao: Optional[str] = None

class Chamado(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    numero_chamado: str
    nome_solicitante: str
    localidade: str
    tipo_problema: str
    descricao: str
    urgencia: str
    foto_id: Optional[str] = None
    foto_filename: Optional[str] = None
    status: str = "Aberto"
    responsavel_id: Optional[str] = None
    responsavel_nome: Optional[str] = None
    data_abertura: str
    data_conclusao: Optional[str] = None
    observacoes: Optional[str] = None

class ChamadoCreate(BaseModel):
    nome_solicitante: str
    localidade: str
    tipo_problema: str
    descricao: str
    urgencia: str

class ChamadoUpdate(BaseModel):
    status: Optional[str] = None
    responsavel_id: Optional[str] = None
    observacoes: Optional[str] = None
    data_conclusao: Optional[str] = None

class Avaliacao(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    chamado_id: str
    estrelas: int
    comentario: Optional[str] = None
    data_avaliacao: str

class AvaliacaoCreate(BaseModel):
    estrelas: int
    comentario: Optional[str] = None

# ==================== AUTH FUNCTIONS ====================

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(hours=24)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Token inválido")
        return username
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido")

# ==================== EMAIL SERVICE ====================

async def enviar_email_notificacao(chamado: Chamado):
    try:
        config = await db.configuracoes.find_one({"id": "config_principal"}, {"_id": 0})
        if not config or not config.get('email_notificacao'):
            return
        
        msg = MIMEMultipart('alternative')
        msg['Subject'] = f"Novo Chamado #{chamado.numero_chamado}"
        msg['From'] = config['smtp_user']
        msg['To'] = config['email_notificacao']
        
        html = f"""
        <html>
          <body style="font-family: Arial, sans-serif;">
            <h2 style="color: #1e3a8a;">Novo Chamado de Manutenção</h2>
            <p><strong>Número:</strong> #{chamado.numero_chamado}</p>
            <p><strong>Solicitante:</strong> {chamado.nome_solicitante}</p>
            <p><strong>Localidade:</strong> {chamado.localidade}</p>
            <p><strong>Tipo:</strong> {chamado.tipo_problema}</p>
            <p><strong>Urgência:</strong> {chamado.urgencia}</p>
            <p><strong>Descrição:</strong> {chamado.descricao}</p>
            <p><strong>Data:</strong> {chamado.data_abertura}</p>
          </body>
        </html>
        """
        
        part = MIMEText(html, 'html')
        msg.attach(part)
        
        with smtplib.SMTP(config['smtp_host'], config['smtp_port']) as server:
            server.starttls()
            server.login(config['smtp_user'], config['smtp_password'])
            server.send_message(msg)
    except Exception as e:
        logger.error(f"Erro ao enviar e-mail: {str(e)}")

# ==================== COUNTER SERVICE ====================

async def get_next_sequence_number():
    counter = await db.counters.find_one_and_update(
        {"_id": "chamado_numero"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return counter.get('seq', 1)

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/login", response_model=Token)
async def login(usuario: UsuarioLogin):
    user = await db.usuarios.find_one({"username": usuario.username}, {"_id": 0})
    if not user or not verify_password(usuario.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    
    access_token = create_access_token(data={"sub": user['username']})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/auth/verify")
async def verify_token(current_user: str = Depends(get_current_user)):
    return {"username": current_user}

# ==================== CHAMADOS ROUTES ====================

@api_router.post("/chamados", response_model=Chamado)
async def criar_chamado(chamado: ChamadoCreate):
    numero = await get_next_sequence_number()
    numero_chamado = f"{numero:05d}"
    
    chamado_obj = Chamado(
        **chamado.model_dump(),
        numero_chamado=numero_chamado,
        data_abertura=datetime.now(timezone.utc).isoformat()
    )
    
    doc = chamado_obj.model_dump()
    await db.chamados.insert_one(doc)
    
    # Enviar e-mail em background
    try:
        await enviar_email_notificacao(chamado_obj)
    except:
        pass
    
    return chamado_obj

@api_router.post("/chamados/{chamado_id}/upload-foto")
async def upload_foto(chamado_id: str, file: UploadFile = File(...)):
    # Validar tamanho (5MB)
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Arquivo muito grande (máximo 5MB)")
    
    # Salvar no GridFS
    file_id = await fs.upload_from_stream(
        file.filename,
        io.BytesIO(content),
        metadata={"chamado_id": chamado_id}
    )
    
    # Atualizar chamado
    await db.chamados.update_one(
        {"id": chamado_id},
        {"$set": {"foto_id": str(file_id), "foto_filename": file.filename}}
    )
    
    return {"foto_id": str(file_id), "filename": file.filename}

@api_router.get("/chamados/{chamado_id}/foto")
async def get_foto(chamado_id: str):
    chamado = await db.chamados.find_one({"id": chamado_id}, {"_id": 0})
    if not chamado or not chamado.get('foto_id'):
        raise HTTPException(status_code=404, detail="Foto não encontrada")
    
    try:
        from fastapi.responses import StreamingResponse
        grid_out = await fs.open_download_stream(ObjectId(chamado['foto_id']))
        
        async def file_iterator():
            while True:
                chunk = await grid_out.read(1024)
                if not chunk:
                    break
                yield chunk
        
        return StreamingResponse(file_iterator(), media_type="image/jpeg")
    except Exception as e:
        raise HTTPException(status_code=404, detail="Foto não encontrada")

@api_router.get("/chamados", response_model=List[Chamado])
async def listar_chamados(status: Optional[str] = None):
    query = {}
    if status:
        query["status"] = status
    
    chamados = await db.chamados.find(query, {"_id": 0}).to_list(1000)
    return chamados

@api_router.get("/chamados/numero/{numero}", response_model=Chamado)
async def buscar_por_numero(numero: str):
    chamado = await db.chamados.find_one({"numero_chamado": numero}, {"_id": 0})
    if not chamado:
        raise HTTPException(status_code=404, detail="Chamado não encontrado")
    return chamado

@api_router.get("/chamados/{chamado_id}", response_model=Chamado)
async def buscar_chamado(chamado_id: str):
    chamado = await db.chamados.find_one({"id": chamado_id}, {"_id": 0})
    if not chamado:
        raise HTTPException(status_code=404, detail="Chamado não encontrado")
    return chamado

@api_router.put("/chamados/{chamado_id}", response_model=Chamado)
async def atualizar_chamado(chamado_id: str, update: ChamadoUpdate, current_user: str = Depends(get_current_user)):
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    
    # Se está atribuindo responsável, buscar o nome
    if 'responsavel_id' in update_data and update_data['responsavel_id']:
        resp = await db.responsaveis.find_one({"id": update_data['responsavel_id']}, {"_id": 0})
        if resp:
            update_data['responsavel_nome'] = resp['nome']
    
    # Se está finalizando, adicionar data
    if update_data.get('status') == 'Finalizado' and not update_data.get('data_conclusao'):
        update_data['data_conclusao'] = datetime.now(timezone.utc).isoformat()
    
    await db.chamados.update_one({"id": chamado_id}, {"$set": update_data})
    
    chamado = await db.chamados.find_one({"id": chamado_id}, {"_id": 0})
    return chamado

@api_router.delete("/chamados/{chamado_id}")
async def excluir_chamado(chamado_id: str, current_user: str = Depends(get_current_user)):
    # Buscar e excluir foto se existir
    chamado = await db.chamados.find_one({"id": chamado_id}, {"_id": 0})
    if chamado and chamado.get('foto_id'):
        try:
            await fs.delete(ObjectId(chamado['foto_id']))
        except:
            pass
    
    # Excluir chamado
    result = await db.chamados.delete_one({"id": chamado_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Chamado não encontrado")
    
    # Excluir avaliação se existir
    await db.avaliacoes.delete_one({"chamado_id": chamado_id})
    
    return {"message": "Chamado excluído com sucesso"}

# ==================== AVALIAÇÕES ROUTES ====================

@api_router.post("/chamados/{chamado_id}/avaliacao", response_model=Avaliacao)
async def criar_avaliacao(chamado_id: str, avaliacao: AvaliacaoCreate):
    # Verificar se chamado existe e está finalizado
    chamado = await db.chamados.find_one({"id": chamado_id}, {"_id": 0})
    if not chamado:
        raise HTTPException(status_code=404, detail="Chamado não encontrado")
    if chamado['status'] != 'Finalizado':
        raise HTTPException(status_code=400, detail="Apenas chamados finalizados podem ser avaliados")
    
    # Verificar se já existe avaliação
    existing = await db.avaliacoes.find_one({"chamado_id": chamado_id})
    if existing:
        raise HTTPException(status_code=400, detail="Chamado já foi avaliado")
    
    avaliacao_obj = Avaliacao(
        chamado_id=chamado_id,
        estrelas=avaliacao.estrelas,
        comentario=avaliacao.comentario,
        data_avaliacao=datetime.now(timezone.utc).isoformat()
    )
    
    doc = avaliacao_obj.model_dump()
    await db.avaliacoes.insert_one(doc)
    
    return avaliacao_obj

@api_router.get("/avaliacoes", response_model=List[Avaliacao])
async def listar_avaliacoes(current_user: str = Depends(get_current_user)):
    avaliacoes = await db.avaliacoes.find({}, {"_id": 0}).to_list(1000)
    return avaliacoes

# ==================== RESPONSÁVEIS ROUTES ====================

@api_router.post("/responsaveis", response_model=Responsavel)
async def criar_responsavel(responsavel: ResponsavelCreate, current_user: str = Depends(get_current_user)):
    responsavel_obj = Responsavel(**responsavel.model_dump())
    doc = responsavel_obj.model_dump()
    await db.responsaveis.insert_one(doc)
    return responsavel_obj

@api_router.get("/responsaveis", response_model=List[Responsavel])
async def listar_responsaveis():
    responsaveis = await db.responsaveis.find({}, {"_id": 0}).to_list(1000)
    return responsaveis

@api_router.put("/responsaveis/{responsavel_id}", response_model=Responsavel)
async def atualizar_responsavel(responsavel_id: str, responsavel: ResponsavelCreate, current_user: str = Depends(get_current_user)):
    update_data = responsavel.model_dump()
    await db.responsaveis.update_one({"id": responsavel_id}, {"$set": update_data})
    resp = await db.responsaveis.find_one({"id": responsavel_id}, {"_id": 0})
    return resp

@api_router.delete("/responsaveis/{responsavel_id}")
async def excluir_responsavel(responsavel_id: str, current_user: str = Depends(get_current_user)):
    result = await db.responsaveis.delete_one({"id": responsavel_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Responsável não encontrado")
    return {"message": "Responsável excluído com sucesso"}

# ==================== CONFIGURAÇÕES ROUTES ====================

@api_router.get("/configuracoes", response_model=Configuracao)
async def obter_configuracoes(current_user: str = Depends(get_current_user)):
    config = await db.configuracoes.find_one({"id": "config_principal"}, {"_id": 0})
    if not config:
        config = Configuracao().model_dump()
        await db.configuracoes.insert_one(config)
    return config

@api_router.put("/configuracoes", response_model=Configuracao)
async def atualizar_configuracoes(config_update: ConfiguracaoUpdate, current_user: str = Depends(get_current_user)):
    update_data = {k: v for k, v in config_update.model_dump().items() if v is not None}
    
    await db.configuracoes.update_one(
        {"id": "config_principal"},
        {"$set": update_data},
        upsert=True
    )
    
    config = await db.configuracoes.find_one({"id": "config_principal"}, {"_id": 0})
    return config

# ==================== DASHBOARD ROUTES ====================

@api_router.get("/dashboard/stats")
async def obter_estatisticas(current_user: str = Depends(get_current_user)):
    total = await db.chamados.count_documents({})
    abertos = await db.chamados.count_documents({"status": "Aberto"})
    em_execucao = await db.chamados.count_documents({"status": "Em Execução"})
    finalizados = await db.chamados.count_documents({"status": "Finalizado"})
    
    avaliacoes = await db.avaliacoes.find({}, {"_id": 0}).to_list(1000)
    media_estrelas = sum(a['estrelas'] for a in avaliacoes) / len(avaliacoes) if avaliacoes else 0
    
    return {
        "total": total,
        "abertos": abertos,
        "em_execucao": em_execucao,
        "finalizados": finalizados,
        "media_avaliacoes": round(media_estrelas, 1)
    }

@api_router.get("/relatorios/por-responsavel")
async def relatorio_por_responsavel(current_user: str = Depends(get_current_user)):
    # Buscar todos os chamados em execução
    chamados_execucao = await db.chamados.find(
        {"status": "Em Execução"},
        {"_id": 0}
    ).to_list(1000)
    
    # Buscar todos os responsáveis
    responsaveis = await db.responsaveis.find({}, {"_id": 0}).to_list(1000)
    
    # Organizar por responsável
    relatorio = []
    responsaveis_map = {r['id']: r for r in responsaveis}
    
    # Agrupar chamados por responsável
    por_responsavel = {}
    for chamado in chamados_execucao:
        resp_id = chamado.get('responsavel_id')
        if resp_id:
            if resp_id not in por_responsavel:
                por_responsavel[resp_id] = []
            por_responsavel[resp_id].append(chamado)
    
    # Criar relatório
    for resp_id, chamados in por_responsavel.items():
        responsavel = responsaveis_map.get(resp_id, {})
        relatorio.append({
            "responsavel_id": resp_id,
            "responsavel_nome": responsavel.get('nome', 'Desconhecido'),
            "responsavel_email": responsavel.get('email', ''),
            "responsavel_telefone": responsavel.get('telefone', ''),
            "total_chamados": len(chamados),
            "chamados": chamados
        })
    
    # Adicionar responsáveis sem chamados
    for resp in responsaveis:
        if resp['id'] not in por_responsavel:
            relatorio.append({
                "responsavel_id": resp['id'],
                "responsavel_nome": resp['nome'],
                "responsavel_email": resp.get('email', ''),
                "responsavel_telefone": resp.get('telefone', ''),
                "total_chamados": 0,
                "chamados": []
            })
    
    # Chamados em execução sem responsável
    sem_responsavel = [c for c in chamados_execucao if not c.get('responsavel_id')]
    if sem_responsavel:
        relatorio.append({
            "responsavel_id": None,
            "responsavel_nome": "Sem Responsável",
            "responsavel_email": "",
            "responsavel_telefone": "",
            "total_chamados": len(sem_responsavel),
            "chamados": sem_responsavel
        })
    
    return relatorio


@api_router.get("/relatorios/por-responsavel")
async def relatorio_por_responsavel(current_user: str = Depends(get_current_user)):
    # Buscar todos os chamados em execução
    chamados_execucao = await db.chamados.find(
        {"status": "Em Execução"},
        {"_id": 0}
    ).to_list(1000)
    
    # Buscar todos os responsáveis
    responsaveis = await db.responsaveis.find({}, {"_id": 0}).to_list(1000)
    
    # Organizar por responsável
    relatorio = []
    responsaveis_map = {r['id']: r for r in responsaveis}
    
    # Agrupar chamados por responsável
    por_responsavel = {}
    for chamado in chamados_execucao:
        resp_id = chamado.get('responsavel_id')
        if resp_id:
            if resp_id not in por_responsavel:
                por_responsavel[resp_id] = []
            por_responsavel[resp_id].append(chamado)
    
    # Criar relatório
    for resp_id, chamados in por_responsavel.items():
        responsavel = responsaveis_map.get(resp_id, {})
        relatorio.append({
            "responsavel_id": resp_id,
            "responsavel_nome": responsavel.get('nome', 'Desconhecido'),
            "responsavel_email": responsavel.get('email', ''),
            "responsavel_telefone": responsavel.get('telefone', ''),
            "total_chamados": len(chamados),
            "chamados": chamados
        })
    
    # Adicionar responsáveis sem chamados
    for resp in responsaveis:
        if resp['id'] not in por_responsavel:
            relatorio.append({
                "responsavel_id": resp['id'],
                "responsavel_nome": resp['nome'],
                "responsavel_email": resp.get('email', ''),
                "responsavel_telefone": resp.get('telefone', ''),
                "total_chamados": 0,
                "chamados": []
            })
    
    # Chamados em execução sem responsável
    sem_responsavel = [c for c in chamados_execucao if not c.get('responsavel_id')]
    if sem_responsavel:
        relatorio.append({
            "responsavel_id": None,
            "responsavel_nome": "Sem Responsável",
            "responsavel_email": "",
            "responsavel_telefone": "",
            "total_chamados": len(sem_responsavel),
            "chamados": sem_responsavel
        })
    
    return relatorio

# ==================== INIT DATA ====================

@app.on_event("startup")
async def startup_event():
    # Criar usuário admin padrão se não existir
    admin = await db.usuarios.find_one({"username": "admin"})
    if not admin:
        admin_obj = Usuario(
            username="admin",
            password_hash=get_password_hash("admin123"),
            role="admin"
        )
        await db.usuarios.insert_one(admin_obj.model_dump())
        logger.info("Usuário admin criado: admin / admin123")

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
