"""분리 검증을 통과한 현재 초안에 가상 교육자료 파일을 준비합니다."""
import io
import os
import subprocess
import urllib.request
import zipfile

TRAINING = 'f1000000-0000-4000-8000-000000000003'
MATERIAL = 'f4000000-0000-4000-8000-000000000001'

def document_bytes():
    files = {
        '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        'word/document.xml': '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>향 서비스 교육자료 — 회의 시연용</w:t></w:r></w:p><w:p><w:r><w:t>이 문서는 가상 예시 자료입니다. 고객의 선호 향과 사용 상황을 먼저 확인합니다.</w:t></w:r></w:p><w:p><w:r><w:t>시향 순서를 안내하고 고객 인계 내용을 정리합니다.</w:t></w:r></w:p><w:sectPr/></w:body></w:document>',
    }
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, 'w', compression=zipfile.ZIP_STORED) as archive:
        for name, text in files.items():
            archive.writestr(zipfile.ZipInfo(name, (2026, 11, 15, 0, 0, 0)), text.encode('utf-8'))
    return stream.getvalue()

if __name__ == '__main__':
    subprocess.run(['bash', 'scripts/mygrowth-draft-isolation.sh', 'verify'], check=True, stdout=subprocess.DEVNULL)
    data = document_bytes()
    key = os.environ['SUPABASE_SERVICE_ROLE_KEY']
    request = urllib.request.Request(
        f'http://127.0.0.1:8001/storage/v1/object/mygrowth-materials/{TRAINING}/{MATERIAL}',
        data=data, method='POST', headers={
            'apikey': key, 'Authorization': 'Bearer ' + key,
            'Content-Type': 'application/octet-stream', 'x-upsert': 'true',
        },
    )
    with urllib.request.urlopen(request) as response:
        assert response.status == 200
    print('가상 교육자료 파일 준비를 완료했습니다.')