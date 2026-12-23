import { Test } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AccessControlService } from '../access-control.service';
import { PrismaService } from '../../../prisma/prisma.service';

const prismaMock = {
  parentStudent: { findMany: jest.fn() },
  group: { findMany: jest.fn() },
  groupStudent: { findMany: jest.fn(), findFirst: jest.fn() },
  class: { findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
  material: { findUnique: jest.fn() },
};

describe('AccessControlService', () => {
  let service: AccessControlService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AccessControlService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = module.get(AccessControlService);
    jest.clearAllMocks();
  });

  describe('getAccessibleGroupIds', () => {
    it('zwraca null dla admina — bez ograniczeń', async () => {
      const result = await service.getAccessibleGroupIds({
        id: 'a1',
        role: 'ADMIN',
      });
      // `null` musi być odróżnialne od `[]` — puste znaczy „żadne".
      expect(result).toBeNull();
      expect(prismaMock.group.findMany).not.toHaveBeenCalled();
    });

    it('dla nauczyciela zwraca jego grupy', async () => {
      prismaMock.group.findMany.mockResolvedValue([{ id: 'g1' }, { id: 'g2' }]);
      const result = await service.getAccessibleGroupIds({
        id: 't1',
        role: 'TEACHER',
      });
      expect(result).toEqual(['g1', 'g2']);
      expect(prismaMock.group.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { teacherId: 't1' } }),
      );
    });

    it('dla ucznia pyta o aktywne członkostwa', async () => {
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      const result = await service.getAccessibleGroupIds({
        id: 's1',
        role: 'STUDENT',
      });
      expect(result).toEqual(['g1']);
      expect(prismaMock.groupStudent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: { in: ['s1'] }, isActive: true },
        }),
      );
    });

    it('dla rodzica zbiera grupy wszystkich dzieci bez duplikatów', async () => {
      prismaMock.parentStudent.findMany.mockResolvedValue([
        { studentId: 'c1' },
        { studentId: 'c2' },
      ]);
      // Oboje dzieci chodzą do g1 — grupa nie może pojawić się dwa razy.
      prismaMock.groupStudent.findMany.mockResolvedValue([
        { groupId: 'g1' },
        { groupId: 'g1' },
        { groupId: 'g2' },
      ]);

      const result = await service.getAccessibleGroupIds({
        id: 'p1',
        role: 'PARENT',
      });
      expect(result).toEqual(['g1', 'g2']);
    });

    it('rodzic bez dzieci nie ma dostępu do żadnej grupy', async () => {
      prismaMock.parentStudent.findMany.mockResolvedValue([]);
      const result = await service.getAccessibleGroupIds({
        id: 'p1',
        role: 'PARENT',
      });
      expect(result).toEqual([]);
      expect(prismaMock.groupStudent.findMany).not.toHaveBeenCalled();
    });
  });

  describe('assertCanReadGroup', () => {
    it('przepuszcza admina bez zapytań', async () => {
      await expect(
        service.assertCanReadGroup({ id: 'a1', role: 'ADMIN' }, 'any'),
      ).resolves.toBeUndefined();
    });

    it('przepuszcza ucznia do własnej grupy', async () => {
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      await expect(
        service.assertCanReadGroup({ id: 's1', role: 'STUDENT' }, 'g1'),
      ).resolves.toBeUndefined();
    });

    // Sedno luki z audytu: uczeń pobierał cudzą grupę razem z e-mailami.
    it('odrzuca ucznia pytającego o cudzą grupę', async () => {
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      await expect(
        service.assertCanReadGroup({ id: 's1', role: 'STUDENT' }, 'obca'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('odrzuca rodzica pytającego o grupę spoza dzieci', async () => {
      prismaMock.parentStudent.findMany.mockResolvedValue([
        { studentId: 'c1' },
      ]);
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      await expect(
        service.assertCanReadGroup({ id: 'p1', role: 'PARENT' }, 'obca'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('przepuszcza nauczyciela prowadzącego zajęcia grupy, choć nie jest do niej przypisany', async () => {
      prismaMock.group.findMany.mockResolvedValue([]);
      prismaMock.class.findFirst.mockResolvedValue({ id: 'c1' });

      await expect(
        service.assertCanReadGroup({ id: 't1', role: 'TEACHER' }, 'g9'),
      ).resolves.toBeUndefined();
      expect(prismaMock.class.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { groupId: 'g9', teacherId: 't1' } }),
      );
    });

    it('odrzuca nauczyciela bez związku z grupą', async () => {
      prismaMock.group.findMany.mockResolvedValue([]);
      prismaMock.class.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCanReadGroup({ id: 't1', role: 'TEACHER' }, 'g9'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // Używane także przy ZAPISIE (status zajęć, frekwencja), gdzie skutki są
  // trwałe — odwołanie zajęć rozsyła powiadomienia uczniom.
  describe('assertCanAccessClass', () => {
    it('przepuszcza nauczyciela przypisanego wprost', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        teacherId: 't1',
        groupId: 'g1',
        studentId: null,
        group: { teacherId: 'inny' },
      });
      await expect(
        service.assertCanAccessClass({ id: 't1', role: 'TEACHER' }, 'c1'),
      ).resolves.toBeUndefined();
    });

    it('przepuszcza nauczyciela dziedziczonego z grupy (teacherId = null)', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        teacherId: null,
        groupId: 'g1',
        studentId: null,
        group: { teacherId: 't1' },
      });
      await expect(
        service.assertCanAccessClass({ id: 't1', role: 'TEACHER' }, 'c1'),
      ).resolves.toBeUndefined();
    });

    it('odrzuca nauczyciela cudzych zajęć', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        teacherId: 'ktos-inny',
        groupId: 'g1',
        studentId: null,
        group: { teacherId: 'ktos-inny' },
      });
      await expect(
        service.assertCanAccessClass({ id: 't1', role: 'TEACHER' }, 'c1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('przepuszcza ucznia do jego lekcji 1:1', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        teacherId: 't1',
        groupId: null,
        studentId: 's1',
        group: null,
      });
      await expect(
        service.assertCanAccessClass({ id: 's1', role: 'STUDENT' }, 'c1'),
      ).resolves.toBeUndefined();
    });

    it('odrzuca ucznia wobec cudzej lekcji 1:1', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        teacherId: 't1',
        groupId: null,
        studentId: 'ktos-inny',
        group: null,
      });
      prismaMock.groupStudent.findMany.mockResolvedValue([]);
      await expect(
        service.assertCanAccessClass({ id: 's1', role: 'STUDENT' }, 'c1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('zwraca 404 dla nieistniejących zajęć', async () => {
      prismaMock.class.findUnique.mockResolvedValue(null);
      await expect(
        service.assertCanAccessClass({ id: 't1', role: 'TEACHER' }, 'brak'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('assertCanReadMaterial', () => {
    it('przepuszcza nauczyciela do materiału, który sam wgrał', async () => {
      prismaMock.material.findUnique.mockResolvedValue({
        uploadedBy: 't1',
        groups: [],
        classes: [],
      });
      await expect(
        service.assertCanReadMaterial({ id: 't1', role: 'TEACHER' }, 'm1'),
      ).resolves.toBeUndefined();
    });

    it('przepuszcza ucznia do materiału jego grupy', async () => {
      prismaMock.material.findUnique.mockResolvedValue({
        uploadedBy: 'admin',
        groups: [{ groupId: 'g1' }],
        classes: [],
      });
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      await expect(
        service.assertCanReadMaterial({ id: 's1', role: 'STUDENT' }, 'm1'),
      ).resolves.toBeUndefined();
    });

    it('odrzuca ucznia wobec materiału obcej grupy', async () => {
      prismaMock.material.findUnique.mockResolvedValue({
        uploadedBy: 'admin',
        groups: [{ groupId: 'obca' }],
        classes: [],
      });
      prismaMock.groupStudent.findMany.mockResolvedValue([{ groupId: 'g1' }]);
      await expect(
        service.assertCanReadMaterial({ id: 's1', role: 'STUDENT' }, 'm1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('przepuszcza admina bez zapytań o powiązania', async () => {
      await expect(
        service.assertCanReadMaterial({ id: 'a1', role: 'ADMIN' }, 'm1'),
      ).resolves.toBeUndefined();
      expect(prismaMock.material.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('getVisibleStudentIds', () => {
    it('uczeń widzi wyłącznie siebie', async () => {
      await expect(
        service.getVisibleStudentIds({ id: 's1', role: 'STUDENT' }),
      ).resolves.toEqual(['s1']);
    });

    it('rodzic widzi swoje dzieci', async () => {
      prismaMock.parentStudent.findMany.mockResolvedValue([
        { studentId: 'c1' },
        { studentId: 'c2' },
      ]);
      await expect(
        service.getVisibleStudentIds({ id: 'p1', role: 'PARENT' }),
      ).resolves.toEqual(['c1', 'c2']);
    });
  });

  // ── assertCanModifyMaterial ────────────────────────────────────────────────
  //
  // Osobno od `assertCanReadMaterial`: prawo do CZYTANIA ma każdy uczeń grupy,
  // do której materiał jest przypięty. Prawo do ZMIANY — tylko autor i admin.

  describe('assertCanModifyMaterial', () => {
    it('przepuszcza autora wgrania', async () => {
      prismaMock.material.findUnique.mockResolvedValue({ uploadedBy: 't1' });
      await expect(
        service.assertCanModifyMaterial({ id: 't1', role: 'TEACHER' }, 'm1'),
      ).resolves.toBeUndefined();
    });

    it('odrzuca nauczyciela, który materiału nie wgrał', async () => {
      prismaMock.material.findUnique.mockResolvedValue({ uploadedBy: 't2' });
      await expect(
        service.assertCanModifyMaterial({ id: 't1', role: 'TEACHER' }, 'm1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('odrzuca nauczyciela nawet gdy materiał jest w jego grupie', async () => {
      // Kluczowa różnica względem odczytu: przypięcie do własnej grupy daje
      // prawo widzieć, ale nie prawo skasować cudzy plik z MinIO.
      prismaMock.material.findUnique.mockResolvedValue({ uploadedBy: 't2' });
      prismaMock.group.findMany.mockResolvedValue([{ id: 'g1' }]);
      await expect(
        service.assertCanModifyMaterial({ id: 't1', role: 'TEACHER' }, 'm1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('przepuszcza admina bez zapytania do bazy', async () => {
      await expect(
        service.assertCanModifyMaterial({ id: 'a1', role: 'ADMIN' }, 'm1'),
      ).resolves.toBeUndefined();
      expect(prismaMock.material.findUnique).not.toHaveBeenCalled();
    });

    it('rzuca 404 dla nieistniejącego materiału', async () => {
      prismaMock.material.findUnique.mockResolvedValue(null);
      await expect(
        service.assertCanModifyMaterial({ id: 't1', role: 'TEACHER' }, 'brak'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── assertCanReadStudent ───────────────────────────────────────────────────

  describe('assertCanReadStudent', () => {
    it('przepuszcza nauczyciela, którego łączą z uczniem zajęcia', async () => {
      prismaMock.class.findFirst.mockResolvedValue({ id: 'c1' });
      await expect(
        service.assertCanReadStudent({ id: 't1', role: 'TEACHER' }, 's1'),
      ).resolves.toBeUndefined();
    });

    it('sprawdza OBIE ścieżki prowadzenia zajęć i OBIE przynależności ucznia', async () => {
      prismaMock.class.findFirst.mockResolvedValue({ id: 'c1' });
      await service.assertCanReadStudent({ id: 't1', role: 'TEACHER' }, 's1');

      // Struktura WHERE, nie tylko wynik: `Class.teacherId` bywa null (prowadzi
      // nauczyciel grupy), a zajęcia 1:1 nie mają `groupId`. Zgubienie którejś
      // gałęzi odcięłoby nauczycielowi dostęp do własnych uczniów.
      const where = prismaMock.class.findFirst.mock.calls[0][0].where;
      expect(where.AND[0].OR).toEqual([
        { teacherId: 't1' },
        { teacherId: null, group: { teacherId: 't1' } },
      ]);
      expect(where.AND[1].OR).toEqual([
        { studentId: 's1' },
        { group: { students: { some: { studentId: 's1', isActive: true } } } },
      ]);
    });

    it('przepuszcza nauczyciela, gdy uczeń jest w jego grupie bez wygenerowanych zajęć', async () => {
      prismaMock.class.findFirst.mockResolvedValue(null);
      prismaMock.groupStudent.findFirst.mockResolvedValue({ id: 'gs1' });
      await expect(
        service.assertCanReadStudent({ id: 't1', role: 'TEACHER' }, 's1'),
      ).resolves.toBeUndefined();
    });

    it('odrzuca nauczyciela bez żadnego powiązania z uczniem', async () => {
      prismaMock.class.findFirst.mockResolvedValue(null);
      prismaMock.groupStudent.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCanReadStudent({ id: 't1', role: 'TEACHER' }, 'obcy'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('uczeń widzi tylko siebie', async () => {
      await expect(
        service.assertCanReadStudent({ id: 's1', role: 'STUDENT' }, 's1'),
      ).resolves.toBeUndefined();
      await expect(
        service.assertCanReadStudent({ id: 's1', role: 'STUDENT' }, 's2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rodzic widzi tylko swoje dzieci', async () => {
      prismaMock.parentStudent.findMany.mockResolvedValue([
        { studentId: 'c1' },
      ]);
      await expect(
        service.assertCanReadStudent({ id: 'p1', role: 'PARENT' }, 'c1'),
      ).resolves.toBeUndefined();

      prismaMock.parentStudent.findMany.mockResolvedValue([
        { studentId: 'c1' },
      ]);
      await expect(
        service.assertCanReadStudent({ id: 'p1', role: 'PARENT' }, 'obce'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('przepuszcza admina bez zapytań', async () => {
      await expect(
        service.assertCanReadStudent({ id: 'a1', role: 'ADMIN' }, 's1'),
      ).resolves.toBeUndefined();
      expect(prismaMock.class.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('assertStudentsInClass', () => {
    const cls = {
      studentId: null,
      attendances: [{ studentId: 'byly' }],
      group: { students: [{ studentId: 's1' }] },
    };

    it('przepuszcza uczniów grupy i tych z istniejącym wpisem', async () => {
      prismaMock.class.findUnique.mockResolvedValue(cls);
      await expect(
        service.assertStudentsInClass('c1', ['s1', 'byly']),
      ).resolves.toBeUndefined();
    });

    it('przepuszcza ucznia zajęć 1:1, które nie mają grupy', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        studentId: 's1',
        attendances: [],
        group: null,
      });
      await expect(
        service.assertStudentsInClass('c1', ['s1']),
      ).resolves.toBeUndefined();
    });

    it('odrzuca całość, gdy choć jeden uczeń jest obcy', async () => {
      prismaMock.class.findUnique.mockResolvedValue(cls);
      await expect(
        service.assertStudentsInClass('c1', ['s1', 'obcy']),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rzuca 404 dla nieistniejących zajęć', async () => {
      prismaMock.class.findUnique.mockResolvedValue(null);
      await expect(service.assertStudentsInClass('x', ['s1'])).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
